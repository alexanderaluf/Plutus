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
  return shell.slice(shell.indexOf("function renderTabScreen"), shell.indexOf("function TabContentFreeze"));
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
  const screenOpen = renderTab.slice(renderTab.indexOf("<Screen"), renderTab.indexOf("<TabPagerPage"));
  assert.match(screenOpen, /freezeOnBlur=\{false\}/);
  assert.match(
    screenOpen,
    /style=\{\[\s*styles\.screen,\s*isFocused \? styles\.focused : isLeaving \? styles\.leaving : styles\.unfocused,?\s*\]\}/,
  );
  assert.match(renderTab, /<TabContentFreeze frozen=\{!isVisible\}>/, "only the content is frozen");
});

/**
 * Tab switches slide the old page out while the new one slides in. The old
 * tab must stay visible, attached and unfrozen until the slide ends: a frozen
 * subtree is hidden by Suspense, and a detached Screen (activityState 0) is
 * removed from the native hierarchy, so either would cut the slide short.
 */
test("the leaving tab stays visible, attached and unfrozen during the slide", () => {
  const renderTab = renderTabSource();
  assert.match(renderTab, /const isLeaving = !isFocused && route === leavingRoute;/);
  assert.match(renderTab, /const isVisible = isFocused \|\| isLeaving;/);
  assert.match(renderTab, /activityState=\{isVisible \? 2 : 0\}/);
  const shell = read("src/shared/navigation/tab-shell.tsx");
  assert.match(shell, /leaving: \{[^}]*display: "flex"[^}]*position: "absolute"/);
  const pager = read("src/shared/navigation/tab-pager.tsx");
  assert.match(pager, /if \(finished\) runOnJS\(finish\)\(id\);/, "the old tab is released only when the slide ends");
  // Regression: releasing the old page's offset in `finish` snapped it back
  // into view behind the new page for a frame before React hid it.
  const finish = pager.slice(pager.indexOf("const finish"), pager.indexOf("const prepare"));
  assert.doesNotMatch(finish.slice(0, finish.indexOf("useEffect")), /leaving\.set/);
  assert.match(finish, /if \(leavingRoute === null\) leaving\.set\(""\);/);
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
