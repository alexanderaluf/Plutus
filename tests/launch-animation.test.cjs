const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
require.extensions[".ts"] = (module, filename) => {
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    filename,
  );
};
const timeline = require("../src/shared/ui/launch-animation-timeline.ts");
const { launchFrame } = timeline;

const splashPlugin = () =>
  JSON.parse(read("app.json")).expo.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
  )[1];

test("the animation lasts one second", () => {
  assert.equal(timeline.LAUNCH_ANIMATION_MS, 1000);
});

test("frame 0 is identical to the native splash screen (invisible hand-over)", () => {
  const config = splashPlugin();
  assert.equal(timeline.NATIVE_IMAGE_SIZE, config.imageWidth);
  assert.equal(timeline.LAUNCH_BACKGROUND, config.backgroundColor);
  assert.match(
    read("src/shared/ui/launch-animation.tsx"),
    new RegExp(`require\\("\\.\\./\\.\\./\\.\\./${config.image.replace("./", "").replace(/[.]/g, "\\.")}"\\)`),
    "the overlay must draw the same artwork as the native splash",
  );
  const first = launchFrame(0);
  assert.equal(first.scale * timeline.LAUNCH_SVG_SIZE, config.imageWidth);
  assert.equal(first.rotateY, 0);
  assert.equal(first.rim, 0);
  assert.equal(first.reed, 0);
  assert.equal(first.gold, 0);
  assert.equal(first.sheen, 0);
  assert.equal(first.halo, 0);
  assert.deepEqual(first.glints, [0, 0, 0]);
  assert.equal(first.opacity, 1);
});

test("the coin is minted before the screen dissolves", () => {
  const beforeFade = launchFrame(0.85);
  assert.equal(beforeFade.rim, 1, "bezel fully drawn");
  assert.equal(beforeFade.gold, 1, "engraving fully gold");
  assert.equal(beforeFade.reed, 1, "milled edge visible");
  assert.equal(beforeFade.opacity, 1, "still fully visible");
  assert.ok(beforeFade.scale > 1.5 * launchFrame(0).scale, "the coin rose towards the viewer");
  // The light sweep crosses the coin while it is visible.
  assert.ok(launchFrame(0.6).sheen > 0 && launchFrame(0.6).sheen < 1);
  // Every glint flashes and is gone before the end.
  for (let i = 0; i < 3; i++) {
    const peak = Math.max(...Array.from({ length: 101 }, (_, k) => launchFrame(k / 100).glints[i]));
    assert.ok(peak > 0.95, `glint ${i} flashes`);
    assert.equal(launchFrame(1).glints[i], 0);
  }
  const last = launchFrame(1);
  assert.equal(last.opacity, 0, "the app is fully revealed at 1 s");
  assert.ok(Math.abs(last.rotateY) < 1e-9, "the coin ends flat");
});

test("the motion is continuous (no jumps between frames)", () => {
  let previous = launchFrame(0);
  for (let k = 1; k <= 1000; k++) {
    const frame = launchFrame(k / 1000);
    for (const key of ["scale", "rotateY", "rim", "gold", "halo", "opacity"])
      assert.ok(
        Math.abs(frame[key] - previous[key]) < (key === "rotateY" ? 0.5 : 0.02),
        `${key} jumps at t=${k / 1000}`,
      );
    previous = frame;
  }
});

test("the root layout holds the native splash and mounts the animation on top", () => {
  const layout = read("src/app/_layout.tsx");
  assert.match(layout, /^void SplashScreen\.preventAutoHideAsync\(\)/m, "must run at module scope");
  assert.match(
    layout,
    /^SplashScreen\.setOptions\(\{ duration: 0, fade: false \}\);/m,
    "the native splash must not cross-fade over the animation (Android default: 400 ms)",
  );
  assert.match(layout, /<LaunchAnimation \/>\s*<\/GestureHandlerRootView>/, "last child, above everything");
  const component = read("src/shared/ui/launch-animation.tsx");
  assert.match(component, /SplashScreen\.hide\(\)/);
  assert.match(component, /pointerEvents="none"/, "never blocks the app");
  assert.match(component, /setTimeout\(start, START_FALLBACK_MS\)/, "starts even if onLoad never fires");
  assert.match(component, /const START_FALLBACK_MS = (\d+);/);
  assert.ok(
    Number(component.match(/const START_FALLBACK_MS = (\d+);/)[1]) <= 250,
    "the static splash must not linger before the animation starts",
  );
  assert.match(component, /fadeDuration=\{0\}/, "Android must not fade images in");
  assert.doesNotMatch(
    component,
    /useAnimatedProps/,
    "SVG prop animation did not reach the native view on Android; animate Views only",
  );
  assert.match(component, /useReducedMotion\(\)/, "respects Reduce Motion");
});

test("the launch screen is black on iOS and Android", () => {
  assert.equal(timeline.LAUNCH_BACKGROUND, "#000000");
  const config = splashPlugin();
  assert.equal(config.backgroundColor, "#000000");
  assert.equal(config.android?.backgroundColor ?? config.backgroundColor, "#000000");
  assert.equal(config.ios?.backgroundColor ?? config.backgroundColor, "#000000");
});

test("every pre-rendered layer exists", () => {
  const component = read("src/shared/ui/launch-animation.tsx");
  const assets = [...component.matchAll(/require\("\.\.\/\.\.\/\.\.\/(assets\/[^"]+)"\)/g)].map((m) => m[1]);
  assert.equal(
    assets.filter((asset) => asset.includes("launch-rim-")).length,
    timeline.RIM_SEGMENTS,
  );
  assert.equal(
    assets.filter((asset) => asset.includes("launch-sheen-")).length,
    timeline.SHEEN_FRAMES,
  );
  for (const asset of assets)
    assert.ok(fs.statSync(path.join(root, asset)).size > 1000, `${asset} must exist and not be empty`);
});

test("the bezel draws segment by segment and the light glides across the relief", () => {
  const { rimSegmentOpacity, sheenFrameOpacity, RIM_SEGMENTS, SHEEN_FRAMES } = timeline;
  assert.deepEqual(
    Array.from({ length: RIM_SEGMENTS }, (_, i) => rimSegmentOpacity(0, i)),
    Array(RIM_SEGMENTS).fill(0),
  );
  assert.deepEqual(
    Array.from({ length: RIM_SEGMENTS }, (_, i) => rimSegmentOpacity(1, i)),
    Array(RIM_SEGMENTS).fill(1),
  );
  // Half drawn: the first half of the segments only.
  assert.equal(rimSegmentOpacity(0.5, 5), 1);
  assert.equal(rimSegmentOpacity(0.5, 6), 0);
  for (const s of [0, 1])
    for (let k = 0; k < SHEEN_FRAMES; k++) assert.equal(sheenFrameOpacity(s, k), 0);
  // At any moment of the sweep at most two neighbouring frames are visible.
  for (let step = 1; step < 100; step++) {
    const visible = Array.from({ length: SHEEN_FRAMES }, (_, k) => sheenFrameOpacity(step / 100, k));
    assert.ok(visible.filter((v) => v > 0).length <= 2);
    assert.ok(Math.max(...visible) > 0.49);
  }
});

test("the coin is fully minted before the app mounts underneath it", () => {
  const frame = launchFrame(timeline.MOUNT_APP_AT);
  assert.equal(frame.rim, 1);
  assert.equal(frame.gold, 1);
  assert.equal(frame.reed, 1);
  assert.equal(frame.opacity, 1, "the fade only starts after the screens have mounted");
  const layout = read("src/app/_layout.tsx");
  assert.match(layout, /<LaunchAppGate[^>]*>\s*<OnboardingGate>/, "screens are gated");
  assert.match(
    layout,
    /<LocalDataProvider>[\s\S]*<LaunchAppGate\b/,
    "data keeps loading above the gate",
  );
  const gate = read("src/shared/ui/launch-gate.tsx");
  assert.match(gate, /const GATE_FALLBACK_MS = \d+;/, "the gate can never hold the app back");
});
