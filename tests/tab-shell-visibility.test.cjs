const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

/**
 * Regression: switching tabs fast (away, back, away within one tick) left two
 * kept-mounted tabs visible at once. They split the height, so the Home list
 * was cut off half-way and another tab was drawn over it.
 *
 * Cause: react-native-screens' `freezeOnBlur` wraps <Screen> — including its
 * own `style` — in DelayedFreeze, whose freeze flag is updated one tick late.
 * A tab could freeze on the stale flag before `display: "none"` committed.
 *
 * Constraint: the Screen must be the direct child of the native
 * ScreenContainer that TabSlot renders. Wrapping it in a View crashes on
 * launch ("Attempt attach child that is not of type RNScreens").
 */
const renderTabSource = () => {
  const shell = read("src/shared/navigation/tab-shell.tsx");
  return shell.slice(shell.indexOf("const renderTab"), shell.indexOf("function TabContentFreeze"));
};

test("the Screen is the direct child returned to the ScreenContainer", () => {
  const renderTab = renderTabSource();
  assert.match(
    renderTab,
    /return \(\s*<Screen\b/,
    "a View around the Screen crashes: ScreenContainer accepts only RNScreens children",
  );
});

test("the Screen is never frozen, so its visibility style always commits", () => {
  const renderTab = renderTabSource();
  const screenOpen = renderTab.slice(renderTab.indexOf("<Screen"), renderTab.indexOf(">", renderTab.indexOf("style=")) + 1);
  assert.match(screenOpen, /freezeOnBlur=\{false\}/);
  assert.match(screenOpen, /style=\{\[styles\.screen, isFocused \? styles\.focused : styles\.unfocused\]\}/);
  assert.match(renderTab, /<TabContentFreeze frozen=\{!isFocused\}>/, "only the content is frozen");
});

test("the content freeze never freezes on a stale flag", () => {
  const shell = read("src/shared/navigation/tab-shell.tsx");
  const freeze = shell.slice(shell.indexOf("function TabContentFreeze"), shell.indexOf("export function TabShell"));
  assert.match(freeze, /if \(!frozen && settled\) \{\s*setSettled\(false\);/, "showing a tab clears the settled flag");
  assert.match(freeze, /<Freeze freeze=\{frozen && settled\}>/, "a shown tab is never frozen");
});

test("no other code uses react-native-screens' freezeOnBlur", () => {
  const offenders = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(entry.name) && /^\s*freezeOnBlur(\s*$|=\{(?!false\}))/m.test(fs.readFileSync(full, "utf8")))
        offenders.push(path.relative(root, full));
    }
  };
  walk(path.join(root, "src"));
  assert.deepEqual(offenders, []);
});
