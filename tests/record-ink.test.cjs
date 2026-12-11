const fs = require("node:fs");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");
const normalizeColor = require("@react-native/normalize-colors");

const compile = (relative) =>
  ts.transpileModule(fs.readFileSync(require.resolve(relative), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;

require.extensions[".ts"] = (module, filename) =>
  module._compile(compile(filename), filename);

function load(relative, mocks) {
  const module = { exports: {} };
  new Function("require", "module", "exports", compile(relative))(
    (name) => mocks[name] ?? {},
    module,
    module.exports,
  );
  return module.exports;
}

const { recordInk } = load("../src/shared/theme/app-theme.tsx", {
  "react-native": {
    processColor(color) {
      const rgba = normalizeColor(color);
      if (rgba == null) return undefined;
      // Android hands back a signed integer.
      return (((rgba << 24) | (rgba >>> 8)) >>> 0) | 0;
    },
  },
});
const { ICON_COLORS } = require("../src/shared/icons/colors.ts");
const {
  brandMonoTree,
} = require("../src/shared/icons/brand-icon-registry.ts");
const { BRAND_ICON_GROUPS } = require("../src/shared/icons/brand-icons.ts");

const rgb = (hex) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
const luminance = (color) => {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

for (const [theme, surface, tint] of [
  ["light", [255, 255, 255], 0.12],
  ["dark", [30, 30, 35], 0.2],
]) {
  test(`record icons stand out in the ${theme} theme, whatever their colour`, () => {
    for (const color of [...ICON_COLORS, "#000000", "#1a237e", "#f7dc6f"]) {
      const ink = recordInk(color, theme === "dark");
      assert.match(ink, /^#[0-9a-f]{6}$/i, color);
      const tile = rgb(color).map((v, i) => v * tint + surface[i] * (1 - tint));
      assert.ok(
        contrast(rgb(ink), tile) >= 4.45,
        `${color} drawn as ${ink} has too little contrast`,
      );
    }
  });
}

test("colours that already stand out are left alone", () => {
  assert.equal(recordInk("#8e24aa", false), "#8e24aa");
  assert.equal(recordInk("#70d2eb", true), "#70d2eb");
  assert.equal(recordInk("not-a-color", false), "not-a-color");
});

test("brand logos are drawn in one ink, so they follow the record's colour", () => {
  for (const group of BRAND_ICON_GROUPS)
    for (const icon of group.icons) {
      const walk = (nodes) => {
        for (const node of nodes) {
          if (typeof node === "string") continue;
          for (const key of ["fill", "stroke"])
            assert.ok(
              [undefined, "none", "currentColor"].includes(node[1][key]),
              `${icon.slug} paints ${key}=${node[1][key]}`,
            );
          if (node[2]) walk(node[2]);
        }
      };
      walk(brandMonoTree(icon).children);
    }
});

test("balances and nets keep their minus sign", () => {
  const { formatBalance, formatCurrency } = load(
    "../src/shared/lib/currency.ts",
    { "@/localization/i18n": { i18n: { resolvedLanguage: "en" } } },
  );
  assert.equal(formatBalance(-39720.09, "ILS"), "-39,720.09₪");
  assert.equal(formatBalance(39720.09, "ILS"), "39,720.09₪");
  assert.equal(formatBalance(0, "ILS"), "0.00₪");
  assert.equal(formatBalance(-0.001, "ILS"), "0.00₪");
  // Callers of the plain formatter draw the sign themselves.
  assert.equal(formatCurrency(-5, "USD"), "5.00$");
});
