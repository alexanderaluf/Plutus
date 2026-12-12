const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

/** Transpiles a TypeScript module and runs it with the given stubs. */
function load(relative, stubs) {
  const source = ts.transpileModule(read(relative), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const module_ = { exports: {} };
  new Function("require", "module", "exports", source)(
    (name) => {
      if (name in stubs) return stubs[name];
      throw new Error(`unexpected import ${name} in ${relative}`);
    },
    module_,
    module_.exports,
  );
  return module_.exports;
}

// A tiny numeric stand-in for React Native's Animated nodes, so the stack's
// interpolators can be evaluated at any progress.
const value = (read_) => ({
  eval: read_,
  interpolate: ({ inputRange, outputRange, extrapolate }) =>
    value((env) => interpolate(read_(env), inputRange, outputRange, extrapolate)),
});
const evaluate = (node, env) => (typeof node === "number" ? node : node.eval(env));
function interpolate(x, inputRange, outputRange, extrapolate) {
  const last = inputRange.length - 1;
  if (extrapolate === "clamp") x = Math.min(inputRange[last], Math.max(inputRange[0], x));
  let i = 0;
  while (i < last - 1 && x > inputRange[i + 1]) i += 1;
  const [a, b] = [inputRange[i], inputRange[i + 1]];
  const t = b === a ? 0 : (x - a) / (b - a);
  return outputRange[i] + t * (outputRange[i + 1] - outputRange[i]);
}
const Animated = {
  add: (a, b) => value((env) => evaluate(a, env) + evaluate(b, env)),
  multiply: (a, b) => value((env) => evaluate(a, env) * evaluate(b, env)),
  subtract: (a, b) => value((env) => evaluate(a, env) - evaluate(b, env)),
};

const tokens = load("src/shared/motion/motion-tokens.ts", {
  "react-native": { Easing: { bezier: () => (t) => t } },
  "react-native-reanimated": { Easing: { bezier: () => ({ factory: () => (t) => t }) } },
});
const origins = load("src/shared/motion/transition-origin.ts", {});
let reduced = false;
const renderStackCardOverlay = () => null;
const transitions = load("src/shared/navigation/stack-transitions.ts", {
  "react-native": { Animated },
  "@/shared/motion/motion-tokens": tokens,
  "@/shared/motion/reduced-motion": { isReduceMotionEnabled: () => reduced },
  "@/shared/motion/transition-origin": origins,
  "./stack-card-overlay": { CARD_RING_WIDTH: 1.5, renderStackCardOverlay },
});

const SCREEN = { width: 400, height: 860 };
// A phone with a status bar and a 3-button navigation bar.
const INSETS = { top: 40, right: 0, bottom: 48, left: 0 };
/** Evaluates an interpolated style for a card at `progress`. */
function styleAt(interpolator, { progress, closing = 0, swiping = 0, inverted = 1 }) {
  const env = { progress, closing, swiping, inverted };
  const style = interpolator({
    current: { progress: value((e) => e.progress) },
    closing: value((e) => e.closing),
    swiping: value((e) => e.swiping),
    inverted: value((e) => e.inverted),
    layouts: { screen: SCREEN },
    insets: INSETS,
    index: 1,
  });
  const card = style.cardStyle ?? {};
  const transform = Object.assign({}, ...(card.transform ?? []));
  const out = {};
  for (const [key, node] of Object.entries(transform)) out[key] = evaluate(node, env);
  for (const key of ["opacity", "borderRadius"])
    if (card[key] !== undefined) out[key] = evaluate(card[key], env);
  const overlay = style.overlayStyle;
  out.overlay = evaluate(overlay.dim, env);
  if (overlay.ring) {
    out.ring = evaluate(overlay.ring.opacity, env);
    out.ringRadius = evaluate(overlay.ring.radius, env);
    out.ringTransform = overlay.ring.transform === card.transform;
  }
  return out;
}

test("the motion curve is ease-in-out: soft start, quick middle, soft end", () => {
  const [x1, y1, x2, y2] = tokens.MOTION_CURVE;
  assert.equal(y1, 0, "starts with zero speed");
  assert.equal(y2, 1, "lands with zero speed");
  assert.ok(x1 > 0.3 && x2 < 0.3, "a gentle start and a long landing");
});

test("a pushed page slides in from the edge and the page beneath dims", () => {
  const start = styleAt(transitions.forSlide, { progress: 0 });
  assert.equal(start.translateX, SCREEN.width);
  assert.equal(start.scale, 1, "opening keeps full size");
  assert.equal(start.borderRadius, 0);
  assert.equal(start.overlay, 0);
  const end = styleAt(transitions.forSlide, { progress: 1 });
  assert.equal(end.translateX, 0);
  assert.equal(end.overlay, tokens.MOTION_SHAPE.dim);
});

test("RTL pages slide in from the other edge", () => {
  const start = styleAt(transitions.forSlide, { progress: 0, inverted: -1 });
  assert.equal(start.translateX, -SCREEN.width);
});

test("going back lifts the page between the safe areas, then slides it away", () => {
  const lift = transitions.backLift(SCREEN, INSETS);
  assert.equal(lift.scale, (SCREEN.height - INSETS.top - INSETS.bottom) / SCREEN.height, "fits between status and navigation bars");
  assert.equal(lift.shiftY, (INSETS.top - INSETS.bottom) / 2);
  for (const mode of [{ closing: 1 }, { swiping: 1 }]) {
    // First the lift: shrunk, rounded, ringed, barely moved.
    const lifted = styleAt(transitions.forSlide, { progress: 0.78, ...mode });
    assert.equal(lifted.scale, lift.scale);
    assert.equal(lifted.translateY, lift.shiftY);
    assert.equal(lifted.borderRadius, tokens.MOTION_SHAPE.backRadius);
    assert.equal(lifted.ring, 1, "a hairline ring outlines the lifted page");
    assert.equal(lifted.ringRadius, tokens.MOTION_SHAPE.backRadius + 1.5);
    assert.equal(lifted.ringTransform, true, "the ring follows the page");
    assert.ok(lifted.translateX < SCREEN.width * tokens.MOTION_SHAPE.backDrift, "it hovers before it leaves");
    // Then the slide away, still lifted.
    const leaving = styleAt(transitions.forSlide, { progress: 0.3, ...mode });
    assert.equal(leaving.scale, lift.scale);
    assert.ok(leaving.translateX > SCREEN.width * 0.5);
    const gone = styleAt(transitions.forSlide, { progress: 0, ...mode });
    assert.equal(gone.translateX, SCREEN.width, "it leaves the screen");
    assert.equal(gone.overlay, 0, "the previous page is fully bright again");
  }
  const resting = styleAt(transitions.forSlide, { progress: 1, closing: 1 });
  assert.deepEqual([resting.scale, resting.borderRadius, resting.translateY, resting.ring], [1, 0, 0, 0], "no jump when going back starts");
  const opening = styleAt(transitions.forSlide, { progress: 0.5 });
  assert.equal(opening.ring, 0, "no ring while a page opens");
  assert.equal(opening.scale, 1);
});

test("the lifted page stays within a sensible scale on any screen", () => {
  const noInsets = transitions.backLift(SCREEN, { top: 0, bottom: 0 });
  assert.equal(noInsets.scale, tokens.MOTION_SHAPE.backScaleMax);
  const short = transitions.backLift({ height: 500 }, { top: 60, bottom: 80 });
  assert.equal(short.scale, tokens.MOTION_SHAPE.backScaleMin);
});

test("a page grows out of its icon and shrinks back into it", () => {
  const icon = { x: 320, y: 40, width: 40, height: 40 };
  const grow = transitions.forContainerTransform(icon);
  const start = styleAt(grow, { progress: 0 });
  assert.equal(start.opacity, 0, "invisible at the icon: nothing hangs over it");
  assert.equal(start.scale, icon.width / SCREEN.width);
  assert.equal(start.translateX, icon.x + icon.width / 2 - SCREEN.width / 2, "centred on the icon");
  assert.equal(start.translateY, icon.y + icon.height / 2 - SCREEN.height / 2);
  assert.equal(start.borderRadius, SCREEN.width / 2, "a rounded pill at the icon's size");
  const end = styleAt(grow, { progress: 1 });
  assert.deepEqual(
    [end.scale, end.translateX, end.translateY, end.borderRadius],
    [1, 0, 0, 0],
  );
  const middle = styleAt(grow, { progress: 0.5 });
  assert.ok(middle.scale > start.scale && middle.scale < 1);
  assert.equal(middle.opacity, 1, "opaque (no offscreen blending) except while icon-sized");
  // Closing: it reaches the icon and fades into it before the spring's tail.
  const fading = styleAt(grow, { progress: 0.08, closing: 1 });
  assert.ok(fading.opacity > 0 && fading.opacity < 1);
  assert.ok(fading.scale < 0.2, "only an icon-sized card fades");
  const tail = styleAt(grow, { progress: 0.02, closing: 1 });
  assert.equal(tail.opacity, 0);
  assert.equal(tail.scale, start.scale);
});

test("pages land crisply instead of crawling through the spring's tail", () => {
  // The spring's last 2% (a long, slow crawl) is treated as arrived.
  const nearlyIn = styleAt(transitions.forSlide, { progress: 0.985 });
  assert.equal(nearlyIn.translateX, 0, "a pushed page is in place");
  const nearlyGone = styleAt(transitions.forSlide, { progress: 0.015, closing: 1 });
  assert.equal(nearlyGone.translateX, SCREEN.width, "a closing page is gone");
  // The spring rests once the page has visibly arrived, so the stack hands
  // touches back without waiting for the tail.
  const { config } = transitions.settleSpring(tokens.MOTION_DURATION.shrink);
  assert.ok(config.restDisplacementThreshold <= 0.02);
  assert.ok(tokens.MOTION_DURATION.shrink < tokens.MOTION_DURATION.grow, "shrinking back is quicker than growing");
});

test("a page opened from an icon closes into the same icon", () => {
  const icon = { x: 300, y: 780, width: 62, height: 62 };
  origins.setPendingTransitionOrigin(icon);
  const opened = transitions.rootScreenOptions({ route: { key: "editor-1", name: "transactions/create" } });
  // Re-rendering, or the close, must reuse the same interpolator and origin.
  const again = transitions.rootScreenOptions({ route: { key: "editor-1", name: "transactions/create" } });
  assert.equal(opened.cardStyleInterpolator, again.cardStyleInterpolator);
  assert.deepEqual(opened.transitionSpec.open, transitions.settleSpring(tokens.MOTION_DURATION.grow));
  assert.deepEqual(opened.transitionSpec.close, transitions.settleSpring(tokens.MOTION_DURATION.shrink));
});

test("an origin goes only to the next pushed route, and only while fresh", () => {
  const before = transitions.rootScreenOptions({ route: { key: "tabs", name: "(tabs)" } });
  assert.equal(before.cardStyleInterpolator, transitions.forSlide);
  origins.setPendingTransitionOrigin({ x: 0, y: 0, width: 40, height: 40 });
  // A route seen before keeps its slide; the new one claims the origin.
  assert.equal(transitions.rootScreenOptions({ route: { key: "tabs", name: "(tabs)" } }).cardStyleInterpolator, transitions.forSlide);
  assert.notEqual(transitions.rootScreenOptions({ route: { key: "ai-1", name: "ai" } }).cardStyleInterpolator, transitions.forSlide);
  // Claimed once: the next route slides in.
  assert.equal(transitions.rootScreenOptions({ route: { key: "details-1", name: "accounts/[id]" } }).cardStyleInterpolator, transitions.forSlide);
  // A stale origin (no push followed the tap in time) is ignored.
  const now = Date.now;
  try {
    origins.setPendingTransitionOrigin({ x: 0, y: 0, width: 40, height: 40 });
    const tappedAt = now();
    Date.now = () => tappedAt + 5000;
    assert.equal(transitions.rootScreenOptions({ route: { key: "late-1", name: "insights" } }).cardStyleInterpolator, transitions.forSlide);
  } finally {
    Date.now = now;
  }
});

test("rows, notifications and widgets open pages with the slide", () => {
  const options = transitions.rootScreenOptions({ route: { key: "budget-7", name: "budgets/[id]" } });
  assert.equal(options.cardStyleInterpolator, transitions.forSlide);
  assert.deepEqual(options.transitionSpec.open, transitions.settleSpring(tokens.MOTION_DURATION.push));
  assert.deepEqual(options.transitionSpec.close, transitions.settleSpring(tokens.MOTION_DURATION.pop));
  assert.equal(options.cardOverlay, renderStackCardOverlay, "dim and ring are drawn by the app's overlay");
  assert.equal(options.gestureEnabled, true);
  assert.equal(options.headerShown, false);
});

test("page transitions run on stall-proof, critically damped springs", () => {
  // Native timing animations jump to the end after a UI-thread stall; native
  // springs advance at most 64 ms per frame (Android and iOS), so they pause.
  for (const duration of [tokens.MOTION_DURATION.push, tokens.MOTION_DURATION.pop, tokens.MOTION_DURATION.grow, tokens.MOTION_DURATION.shrink]) {
    const { animation, config } = transitions.settleSpring(duration);
    assert.equal(animation, "spring");
    assert.equal(config.overshootClamping, true, "never overshoots");
    assert.ok(Math.abs(config.damping ** 2 - 4 * config.stiffness * config.mass) < 1e-6, "critically damped: soft start and landing");
    // Closed form of a critically damped spring from rest: 99% at the token.
    const omega = Math.sqrt(config.stiffness / config.mass);
    const t = duration / 1000;
    const covered = 1 - (1 + omega * t) * Math.exp(-omega * t);
    assert.ok(Math.abs(covered - 0.99) < 0.002, `${duration} ms covers 99%`);
  }
  const source = read("src/shared/navigation/stack-transitions.ts");
  assert.equal((source.match(/animation: "timing"/g) ?? []).length, 2, "timing only for the Reduce Motion cross-fade");
});

test("the AI chat keeps its start edge for the sidebar swipe", () => {
  assert.equal(transitions.rootScreenOptions({ route: { key: "ai-2", name: "ai" } }).gestureEnabled, false);
});

test("Reduce Motion turns every page change into a short cross-fade", () => {
  reduced = true;
  try {
    origins.setPendingTransitionOrigin({ x: 0, y: 0, width: 40, height: 40 });
    const options = transitions.rootScreenOptions({ route: { key: "profile-9", name: "profile/index" } });
    assert.equal(options.cardStyleInterpolator, transitions.forReducedMotion);
    assert.equal(options.transitionSpec.open.config.duration, tokens.MOTION_DURATION.reduced);
    const half = styleAt(transitions.forReducedMotion, { progress: 0.5 });
    assert.equal(half.opacity, 0.5);
    assert.equal(half.translateX, undefined, "nothing moves");
  } finally {
    reduced = false;
  }
});

test("the root stack is the JS stack with the app's transitions", () => {
  const layout = read("src/app/_layout.tsx");
  assert.match(layout, /import \{ Stack \} from "expo-router\/js-stack";/);
  assert.doesNotMatch(layout, /import \{[^}]*\bStack\b[^}]*\} from "expo-router";/, "not the native stack");
  assert.match(layout, /\.\.\.rootScreenOptions\(props\)/);
  assert.match(layout, /<Stack\s[^>]*screenOptions=\{screenOptions\}/);
});

test("every navigation motion uses the shared, stall-proof motion", () => {
  const files = {
    "src/shared/navigation/stack-transitions.ts": /settleSpring\(MOTION_DURATION\.push\)/,
    "src/shared/navigation/tab-pager.tsx": /withMotion\(1, MOTION_DURATION\.tab,/,
    "src/shared/ui/sliding-indicator.tsx": /withMotion\(x \+ size, MOVE_DURATION\)/,
    "src/shared/navigation/bottom-navigation.tsx": /withMotion\(0, ACTION_ICON_IN\)/,
    "src/features/local-ai/components/chat-sidebar.tsx": /withMotion\(open \? 1 : 0, MOTION_DURATION\.sidebar,/,
  };
  for (const [file, pattern] of Object.entries(files)) {
    const source = read(file);
    assert.match(source, pattern, `${file} uses the shared motion`);
    assert.doesNotMatch(source, /Easing\.(bezier|in|out|inOut)\(/, `${file} has no curve of its own`);
    assert.doesNotMatch(source, /withTiming\(/, `${file} has no wall-clock timing that a stall would skip`);
    assert.doesNotMatch(source, /withSpring\([^)]*stiffness/, `${file} has no spring of its own`);
  }
});

test("the pill and the sidebar card move with transforms, not layout", () => {
  const pill = read("src/shared/ui/sliding-indicator.tsx");
  const pillStyle = pill.slice(pill.indexOf("const animatedStyle"), pill.indexOf("if (!frame) return null;"));
  assert.doesNotMatch(pillStyle, /\b(left|width):/, "no layout props per frame");
  assert.match(pillStyle, /scaleX: visible \/ width/);
  const sidebar = read("src/features/local-ai/components/chat-sidebar.tsx");
  const cardStyle = sidebar.slice(sidebar.indexOf("const cardStyle"), sidebar.indexOf("const corners"));
  assert.doesNotMatch(cardStyle, /borderRadius/, "corners are switched, not re-clipped every frame");
});

test("withMotion follows the curve, honours Reduce Motion, and pauses through a stall", () => {
  const motion = load("src/shared/motion/with-motion.ts", {
    "react-native-reanimated": {
      defineAnimation: (_value, factory) => factory(),
    },
    "./motion-tokens": tokens,
  });
  const source = read("src/shared/motion/with-motion.ts");
  assert.doesNotMatch(source, /reduceMotion:/, "left unset, so Reanimated follows the system setting");
  const animation = motion.withMotion(100, 340);
  animation.onStart(animation, 0, 1000);
  let now = 1000;
  const frame = (ms) => {
    now += ms;
    return animation.onFrame(animation, now);
  };
  frame(16);
  const before = animation.current;
  assert.equal(frame(500), false, "a 500 ms stall does not finish it");
  assert.ok(animation.current - before <= (100 * motion.MAX_FRAME_STEP_MS) / 340 + 1e-9, "it advances one capped step");
  let frames = 0;
  while (!frame(16)) frames += 1;
  assert.ok(frames > 15, "the rest of the curve is still shown");
  assert.equal(animation.current, 100);
  // Slow start, quick middle, soft landing.
  assert.ok(motion.motionCurve(0.1) < 0.03);
  assert.ok(motion.motionCurve(0.5) > 0.55 && motion.motionCurve(0.5) < 0.8);
  assert.ok(motion.motionCurve(0.9) > 0.98);
  for (let x = 0; x < 1; x += 0.05) assert.ok(motion.motionCurve(x + 0.05) >= motion.motionCurve(x), "monotonic");
});

test("deferred sections wait for the page transition instead of stalling it", () => {
  const tracker = load("src/shared/motion/transition-tracker.ts", {});
  let ran = 0;
  tracker.markTransitionStart("editor");
  tracker.runAfterTransitions(() => (ran += 1));
  assert.equal(ran, 0);
  tracker.markTransitionEnd("editor");
  assert.equal(ran, 1);
  tracker.runAfterTransitions(() => (ran += 1));
  assert.equal(ran, 2, "runs at once when nothing animates");
  const ready = read("src/shared/lib/use-post-frame-ready.ts");
  assert.match(ready, /runAfterTransitions\(\(\) => setReady\(true\)\)/);
  const layout = read("src/app/_layout.tsx");
  assert.match(layout, /screenListeners=\{trackTransitions\}/);
  assert.match(layout, /transitionStart: \(\) => markTransitionStart\(route\.key\)/);
});

test("pushed pages slide in as one piece, without a second entrance on top", () => {
  const layout = read("src/app/_layout.tsx");
  assert.match(layout, /screenLayout=\{pageLayout\}/);
  assert.match(layout, /<LayoutAnimationConfig skipEntering=\{route\.name !== "\(tabs\)"\}>/);
});

test("icons that open pages pass themselves as the transition origin", () => {
  const header = read("src/shared/navigation/tab-header.tsx");
  assert.match(header, /navigateFromView\(aiKey\.current, \(\) => router\.push\("\/ai"\)\)/);
  assert.match(header, /navigateFromView\(profileKey\.current, \(\) =>\s*router\.push\("\/profile"\)/);
  const shell = read("src/shared/navigation/tab-shell.tsx");
  assert.match(shell, /navigateFromView\(actionKey, \(\) => router\.push\("\/transactions\/create"\)\)/);
  assert.match(shell, /navigateFromView\(actionKey, \(\) => router\.push\("\/accounts\/create"\)\)/);
});

test("tab switches slide instead of replaying the page entrance", () => {
  const shell = read("src/shared/navigation/tab-shell.tsx");
  assert.doesNotMatch(shell, /tabEntries\.announce\(/, "the navbar no longer replays entrances");
  assert.match(shell, /<LayoutAnimationConfig skipEntering=\{route !== initialRoute\}>/);
  assert.match(shell, /prepare\(\s*tabRouteName\(activeItem\),\s*tabRouteName\(tabId\),\s*isRTL \? !towardsEnd : towardsEnd,\s*\);\s*switchTab\(tabId, \{\}\);/, "the slide is prepared before the switch commits");
});

test("profile settings pages are stack routes", () => {
  for (const page of ["index", "theme", "language", "backup", "converter", "security"])
    assert.ok(fs.existsSync(path.join(root, `src/app/profile/settings/${page}.tsx`)), page);
  const profile = read("src/features/profile/profile-screen.tsx");
  assert.doesNotMatch(profile, /useState<ProfilePage>/, "no in-screen page switching");
  assert.match(profile, /router\.push\("\/profile\/settings"\)/);
});

test("the sidebar closes before back leaves the chat, and hides from accessibility when closed", () => {
  const sidebar = read("src/features/local-ai/components/chat-sidebar.tsx");
  assert.match(sidebar, /if \(!open\) return;\s*const subscription = BackHandler\.addEventListener/);
  assert.match(sidebar, /accessibilityElementsHidden=\{!open\}\s*collapsable=\{false\}/);
  const screen = read("src/features/local-ai/local-ai-screen.tsx");
  assert.match(screen, /<ChatSidebarLayout/);
  assert.doesNotMatch(screen, /ChatHistorySheet/);
});

/**
 * Regression (Samsung A54 release build): a `withMotion` callback without the
 * "worklet" directive stayed a plain JS function; the UI thread called it at
 * the end of an animation and the app crashed with "[Worklets] Tried to
 * synchronously call a Remote Function". Reanimated's Babel plugin only
 * workletizes callbacks of its own functions (withTiming, withSpring, …).
 */
test("every withMotion callback is a worklet", () => {
  const files = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(entry.name)) files.push(full);
    }
  };
  walk(path.join(root, "src"));
  let callbacks = 0;
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/withMotion\([^;]*?,\s*\(([^)]*)\)\s*=>\s*\{/g)) {
      callbacks += 1;
      const after = source.slice(match.index + match[0].length).trimStart();
      assert.ok(after.startsWith('"worklet";'), `${path.relative(root, file)}: withMotion callback needs "worklet"`);
    }
  }
  assert.ok(callbacks >= 3, "the guard sees the pager, navbar and sidebar callbacks");
  const motion = read("src/shared/motion/with-motion.ts");
  for (const name of ["motionCurve", "onFrame", "onStart"]) {
    const body = motion.slice(motion.indexOf(`function ${name}(`));
    assert.match(body.slice(body.indexOf("{") + 1).trimStart(), /^"worklet";/, `${name} is a worklet`);
  }
});
