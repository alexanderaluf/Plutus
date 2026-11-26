const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const sourceRoot = path.join(root, "src");
require.extensions[".ts"] = (module, filename) => {
  const source = ts
    .transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replace(
      /require\("@\/([^\"]+)"\)/g,
      (_, relative) =>
        `require(${JSON.stringify(path.join(sourceRoot, relative))})`,
    );
  module._compile(source, filename);
};

const {
  applyStableOrder,
  hasRelativeReorder,
  listOrderSignature,
  mergeStableOrder,
} = require("../src/shared/lib/list-order.ts");

const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

test("inserts and removals are not reorders", () => {
  assert.equal(hasRelativeReorder(["a", "b", "c"], ["a", "b", "c"]), false);
  assert.equal(hasRelativeReorder(["a", "b", "c"], ["new", "a", "b", "c"]), false);
  assert.equal(hasRelativeReorder(["a", "b", "c"], ["a", "x", "b", "c", "y"]), false);
  assert.equal(hasRelativeReorder(["a", "b", "c"], ["a", "c"]), false);
  assert.equal(hasRelativeReorder([], ["a", "b"]), false);
  assert.equal(hasRelativeReorder(["a", "b"], []), false);
});

test("a surviving item that changes position is a reorder", () => {
  // The production crash: the saved category jumped up the usage ranking.
  assert.equal(
    hasRelativeReorder(
      ["aurora", "utilities", "food", "car", "groceries", "travel", "health", "bills", "rent", "shopping"],
      ["aurora", "utilities", "food", "car", "groceries", "travel", "health", "shopping", "bills", "rent"],
    ),
    true,
  );
  assert.equal(hasRelativeReorder(["a", "b"], ["b", "a"]), true);
  assert.equal(hasRelativeReorder(["a", "b", "c"], ["c", "new", "a"]), true);
});

test("stable order keeps shown items in place and appends new ones", () => {
  const frozen = ["aurora", "food", "travel"];
  assert.equal(mergeStableOrder(frozen, ["travel", "food", "aurora"]), frozen);
  assert.deepEqual(mergeStableOrder(frozen, ["new", "travel", "aurora"]), [
    "aurora",
    "food",
    "travel",
    "new",
  ]);
  const items = [{ id: "travel" }, { id: "new" }, { id: "aurora" }];
  assert.deepEqual(
    applyStableOrder(items, ["aurora", "food", "travel"], (item) => item.id).map(
      (item) => item.id,
    ),
    ["aurora", "travel", "new"],
  );
});

test("the transaction editor freezes its category ranking", () => {
  const editor = read("src/features/transactions/transaction-editor-screen.tsx");
  assert.match(editor, /useStableOrder\(\s*rankedRootCategories/);
  assert.doesNotMatch(
    editor,
    /const rootCategories = useMemo\(\s*\(\) => rankRootCategories/,
    "re-ranking the mounted chips after a save crashes Android release builds",
  );
  const flow = read("src/features/transactions/components/transaction-flow-section.tsx");
  assert.match(flow, /<View collapsable=\{false\} style=\{styles\.categoryWrap\}>/);
});

test("lists sorted by values a save can change remount instead of moving rows", () => {
  const guarded = [
    "src/features/home/home-screen.tsx",
    "src/features/search/search-screen.tsx",
    "src/features/accounts/account-details-screen.tsx",
    "src/features/budgets/budgets-screen.tsx",
    "src/features/budgets/budget-details-screen.tsx",
    "src/features/categories/categories-screen.tsx",
    "src/features/categories/category-details-screen.tsx",
    "src/features/recurring/recurring-screen.tsx",
    "src/features/reports/reports-screen.tsx",
    "src/features/local-ai/components/chat-history-sheet.tsx",
  ];
  for (const file of guarded) {
    const source = read(file);
    assert.match(source, /useReorderKey\(/, `${file} must use useReorderKey`);
    assert.match(
      source,
      /rowOrderKey|sliceOrderKey/,
      `${file} must put the reorder key in its row keys`,
    );
  }
});

test("pointerEvents toggled with state never changes Fabric flattening", () => {
  const files = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".tsx")) files.push(full);
    }
  };
  walk(sourceRoot);
  const toggle = /pointerEvents=\{[^}]*\?\s*"(?:none|auto)"\s*:\s*"(?:none|auto)"\s*\}/g;
  const offenders = [];
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(toggle)) {
      // Props of the same JSX element: from its opening `<` to the toggle.
      const start = source.lastIndexOf("<", match.index);
      const props = source.slice(start, match.index);
      if (!/collapsable=\{false\}/.test(props))
        offenders.push(
          `${path.relative(root, file)}:${source.slice(0, match.index).split("\n").length}`,
        );
    }
  }
  assert.deepEqual(
    offenders,
    [],
    'a "none"/"auto" toggle needs collapsable={false}, or it reparents children mid-save',
  );
});

test("no plain View changes Fabric flattening with state (scripts/audit-view-flattening.cjs)", () => {
  const { auditViewFlattening } = require("../scripts/audit-view-flattening.cjs");
  const findings = auditViewFlattening().map(
    (finding) => `${finding.file}:${finding.line} ${finding.reasons.join("; ")}`,
  );
  assert.deepEqual(
    findings,
    [],
    "pin these Views with collapsable={false} (see docs/android-mount-crash-safety.md)",
  );
});

test("the audit flags a View whose only visual prop is conditional", () => {
  const os = require("node:os");
  const { auditFile } = require("../scripts/audit-view-flattening.cjs");
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "flatten-")), "probe.tsx");
  fs.writeFileSync(
    file,
    `import { View } from "react-native";
export function Probe({ busy, last, excluded }: { busy: boolean; last: boolean; excluded: boolean }) {
  return (
    <>
      <View pointerEvents={busy ? "none" : "auto"} />
      <View className={last ? "" : "border-b border-border"} />
      <View style={excluded ? { opacity: 0.6 } : undefined} />
      <View collapsable={false} style={excluded ? { opacity: 0.6 } : undefined} />
      <View className="bg-surface" style={excluded ? { opacity: 0.6 } : undefined} />
      <View className={busy ? "bg-accent" : "border border-border"} />
    </>
  );
}
`,
  );
  assert.deepEqual(
    auditFile(file).map((finding) => finding.line),
    [5, 6, 7],
  );
});

test("short value-ranked lists put their order in row keys", () => {
  assert.equal(listOrderSignature(["a", "b"]), "a|b");
  const files = {
    "src/features/search/components/active-filters.tsx": /key=\{`\$\{order\}:\$\{item\.id\}`\}/,
    "src/features/transactions/transaction-detail-sheet.tsx": /key=\{`\$\{historyOrder\}:\$\{item\.key\}`\}/,
    "src/features/accounts/components/details/account-credit-holds-card.tsx": /listOrderSignature\(items\.map/,
    "src/features/accounts/components/details/account-activity-card.tsx": /listOrderSignature\(others\.map/,
    "src/features/reports/components/period-review-sheet.tsx": /listOrderSignature\(changes\.map/,
  };
  for (const [file, pattern] of Object.entries(files))
    assert.match(read(file), pattern, file);
  assert.match(
    read("src/features/budgets/budget-editor-screen.tsx"),
    /useStableOrder\(\s*rankedCategoryOptions/,
  );
});
