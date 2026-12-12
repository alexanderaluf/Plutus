const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

/** Loads src/shared/lib/haptics.ts against a fake expo-haptics and platform. */
function loadHaptics(os, { androidRejects = false, throws = false } = {}) {
  const calls = [];
  const expoHaptics = {
    AndroidHaptics: { Virtual_Key: "virtual-key", Confirm: "confirm", Reject: "reject" },
    ImpactFeedbackStyle: { Light: "light", Heavy: "heavy" },
    NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
    impactAsync: async (style) => {
      if (throws) throw new Error("native");
      calls.push(["impact", style]);
    },
    notificationAsync: async (type) => {
      if (throws) throw new Error("native");
      calls.push(["notification", type]);
    },
    performAndroidHapticsAsync: (type) => {
      if (throws) throw new Error("native module missing");
      calls.push(["android", type]);
      return androidRejects ? Promise.reject(new Error("not supported")) : Promise.resolve();
    },
  };
  const source = ts.transpileModule(read("src/shared/lib/haptics.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", source)(
    (name) =>
      name === "expo-haptics"
        ? expoHaptics
        : name === "react-native"
          ? { Platform: { OS: os } }
          : require(name),
    module,
    module.exports,
  );
  return { haptics: module.exports.haptics, calls };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("three distinct feels on iOS", async () => {
  const { haptics, calls } = loadHaptics("ios");
  haptics.action();
  haptics.commit();
  haptics.destructive();
  await flush();
  assert.deepEqual(calls, [
    ["impact", "light"],
    ["notification", "success"],
    ["notification", "warning"],
  ]);
});

test("three distinct feels on Android use the system haptics engine", async () => {
  const { haptics, calls } = loadHaptics("android");
  haptics.action();
  haptics.commit();
  haptics.destructive();
  await flush();
  assert.deepEqual(calls, [
    ["android", "virtual-key"],
    ["android", "confirm"],
    ["android", "reject"],
  ]);
});

test("Android before 11 (Confirm/Reject unsupported) falls back to the same feels", async () => {
  const { haptics, calls } = loadHaptics("android", { androidRejects: true });
  haptics.commit();
  haptics.destructive();
  await flush();
  await flush();
  assert.deepEqual(calls, [
    ["android", "confirm"],
    ["android", "reject"],
    ["notification", "success"],
    ["notification", "warning"],
  ]);
});

test("haptics never throw, even without the native module", async () => {
  const { haptics } = loadHaptics("android", { throws: true });
  assert.doesNotThrow(() => {
    haptics.action();
    haptics.commit();
    haptics.destructive();
  });
  const ios = loadHaptics("ios", { throws: true }).haptics;
  assert.doesNotThrow(() => ios.commit());
  await flush();
});

test("the navbar quick-action button plays the action feel", () => {
  assert.match(
    read("src/shared/navigation/bottom-navigation.tsx"),
    // The second argument is the button itself, for pages that grow out of it.
    /onPress=\{\(\) => \{\s*haptics\.action\(\);\s*onActionPress\(activeItem(, actionKey\.current)?\);/,
  );
});

test("every create/edit plays commit and every delete plays destructive, after the write", () => {
  const commit = [
    "src/features/transactions/transaction-editor-screen.tsx",
    "src/features/accounts/account-create-screen.tsx",
    "src/features/budgets/budget-editor-screen.tsx",
    "src/features/budgets/budget-details-screen.tsx",
    "src/features/categories/category-editor-screen.tsx",
    "src/features/recurring/recurring-editor-screen.tsx",
    "src/features/recurring/recurring-details-screen.tsx",
    "src/features/recurring/use-recurring-actions.ts",
    "src/features/profile/user-editor-screen.tsx",
    "src/features/profile/manage-profiles-screen.tsx",
    "src/features/profile/components/theme-settings-page.tsx",
    "src/features/profile/components/language-settings-page.tsx",
    "src/features/profile/components/security-settings-page.tsx",
    "src/features/profile/components/backup-management.tsx",
    "src/features/onboarding/onboarding-screen.tsx",
    "src/features/local-ai/local-ai-screen.tsx",
    "src/features/local-ai/ai-settings-screen.tsx",
  ];
  const destructive = [
    "src/features/transactions/transaction-detail-sheet.tsx",
    "src/features/accounts/account-details-screen.tsx",
    "src/features/budgets/budget-details-screen.tsx",
    "src/features/categories/components/category-delete-sheet.tsx",
    "src/features/recurring/recurring-details-screen.tsx",
    "src/features/profile/components/profile-delete-sheet.tsx",
    "src/features/onboarding/onboarding-gate.tsx",
    "src/features/local-ai/local-ai-screen.tsx",
    "src/features/local-ai/ai-settings-screen.tsx",
  ];
  for (const file of commit)
    assert.match(read(file), /haptics\.commit\(\)/, `${file} must play haptics.commit()`);
  for (const file of destructive)
    assert.match(read(file), /haptics\.destructive\(\)/, `${file} must play haptics.destructive()`);

  // A haptic is a confirmation: it follows the awaited write, never precedes it.
  const write = /await\s+(updateDocument|upsertRecord|removeRecord|replaceDocument|deleteProfile|selectProfile|processRecurringPayment|processDueRecurringPayments|download\.remove|proposals\.execute)\b/;
  for (const file of new Set([...commit, ...destructive])) {
    const source = read(file);
    for (const match of source.matchAll(/haptics\.(commit|destructive)\(\)/g)) {
      const before = source.slice(Math.max(0, match.index - 1500), match.index);
      assert.match(before, write, `${file}: haptics.${match[1]}() must come after an awaited write`);
    }
  }
});

test("delete flows never play the commit feel and saves never play the destructive feel", () => {
  for (const file of [
    "src/features/transactions/transaction-detail-sheet.tsx",
    "src/features/accounts/account-details-screen.tsx",
    "src/features/categories/components/category-delete-sheet.tsx",
    "src/features/profile/components/profile-delete-sheet.tsx",
  ])
    assert.doesNotMatch(read(file), /haptics\.commit\(\)/, file);
  for (const file of [
    "src/features/transactions/transaction-editor-screen.tsx",
    "src/features/accounts/account-create-screen.tsx",
    "src/features/categories/category-editor-screen.tsx",
    "src/features/budgets/budget-editor-screen.tsx",
  ])
    assert.doesNotMatch(read(file), /haptics\.destructive\(\)/, file);
});
