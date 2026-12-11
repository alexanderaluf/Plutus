const fs = require("node:fs");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

function load() {
  const compiled = ts.transpileModule(
    fs.readFileSync(
      require.resolve("../src/features/home/components/pinned-controls.tsx"),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const state = { pinned: false, listeners: [] };
  const scrollY = {
    interpolate: (config) => ({ interpolate: config }),
    addListener: (listener) => state.listeners.push(listener),
    removeListener() {},
  };
  const mocks = {
    react: {
      useEffect: (effect) => void effect(),
      useMemo: (create) => create(),
      useState: () => [state.pinned, (next) => (state.pinned = next)],
    },
    "react-native": {
      Animated: { View: "Animated.View" },
      StyleSheet: { create: (styles) => styles },
    },
    "@/shared/ui/safe-area-gradients": { PinnedControlsFade: "Fade" },
  };
  const module = { exports: {} };
  new Function("require", "module", "exports", compiled)(
    (name) => mocks[name] ?? require(name),
    module,
    module.exports,
  );
  return { ...module.exports, scrollY, state };
}

const flatten = (style) =>
  Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

test("scrolling reveals the pinned controls without waiting for JavaScript", () => {
  const { PinnedControls, scrollY, state } = load();
  const view = PinnedControls({ scrollY, pinAt: 400, top: 32, children: "x" });
  // No listener has run: the controls are mounted and driven by the scroll
  // position alone, parked above the screen until it reaches `pinAt`.
  assert.equal(state.pinned, false);
  const { transform, top } = flatten(view.props.style);
  const { inputRange, outputRange, extrapolate } =
    transform[0].translateY.interpolate;
  assert.equal(top, 32);
  // Android rounds offsets to whole pixels, so it may land just short.
  assert.ok(inputRange[1] <= 400 && inputRange[1] >= 399);
  assert.ok(inputRange[1] - inputRange[0] < 1, "appears at once");
  assert.ok(outputRange[0] <= -600, "parked off screen");
  assert.equal(outputRange[1], 0);
  assert.equal(extrapolate, "clamp");
  // Touches always land on what is drawn, even while JavaScript is behind.
  assert.equal(view.props.pointerEvents, "box-none");
  assert.equal(view.props.accessibilityElementsHidden, true);
});

test("the pinned controls stay parked until the page is measured", () => {
  const { PinnedControls, scrollY } = load();
  const view = PinnedControls({ scrollY, pinAt: null, top: 32, children: "x" });
  assert.ok(flatten(view.props.style).transform[0].translateY <= -600);
});

test("the scrolling copy gives way to the pinned one", () => {
  const { ScrollingControls, scrollY, state } = load();
  let view = ScrollingControls({ scrollY, pinAt: 400, children: "x" });
  assert.deepEqual(view.props.style.opacity.interpolate.outputRange, [1, 0]);
  assert.equal(view.props.pointerEvents, "auto");
  state.listeners.at(-1)({ value: 401 });
  view = ScrollingControls({ scrollY, pinAt: 400, children: "x" });
  assert.equal(view.props.pointerEvents, "none");
  assert.equal(view.props.accessibilityElementsHidden, true);
});
