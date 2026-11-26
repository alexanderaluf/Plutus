#!/usr/bin/env node
/**
 * Finds plain React Native `<View>`s whose Fabric view-flattening depends on
 * state. Such a View is removed from the native tree in one render and
 * created in the next (or the reverse); Fabric then re-parents all of its
 * children at once, and the Android mounting layer can crash with
 *
 *   IllegalStateException: addViewAt: failed to insert view [N] into parent
 *   [M] at index K — The specified child already has a parent.
 *
 * Rule (react-native ViewShadowNode::initialize): a View keeps a native view
 * when it has collapsable={false}, pointerEvents none/box-only, nativeID,
 * testID, accessible, opacity != 1, a transform, a positioned zIndex,
 * display:none, overflow:hidden, any event listener (onLayout, touch),
 * a background/border/shadow, accessibilityElementsHidden or
 * importantForAccessibility != auto, among others. Animated.View (RN and
 * Reanimated) always sets collapsable={false} and is therefore never flagged.
 *
 * A View that is safe for a reason the audit cannot see (e.g. a `style` prop
 * that every caller fills with layout only) can be waived with a comment on
 * one of the two lines above it: `// flattening-audit: <why it is safe>`.
 *
 * Usage: node scripts/audit-view-flattening.cjs [--json]
 * Exit code 1 when a state-dependent View is found.
 */
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");

const FLATTEN_PROPS = new Set([
  "pointerEvents",
  "nativeID",
  "testID",
  "accessible",
  "accessibilityElementsHidden",
  "accessibilityViewIsModal",
  "importantForAccessibility",
  "removeClippedSubviews",
  "focusable",
  "renderToHardwareTextureAndroid",
  "needsOffscreenAlphaCompositing",
  "screenReaderFocusable",
]);
const STYLE_KEYS = new Set([
  "opacity",
  "transform",
  "zIndex",
  "display",
  "overflow",
  "backgroundColor",
  "borderWidth",
  "borderTopWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderRightWidth",
  "borderStartWidth",
  "borderEndWidth",
  "borderBlockWidth",
  "borderInlineWidth",
  "shadowColor",
  "boxShadow",
  "elevation",
  "filter",
  "mixBlendMode",
  "isolation",
  "outlineWidth",
  "experimental_backgroundImage",
  "backgroundImage",
  "cursor",
]);
// Tailwind/Uniwind classes that create a native view.
const CLASS_FORMS_VIEW =
  /^(?:[a-z0-9-]+:)*(?:bg-(?!transparent\b|none\b)|border(?:-[xytblrse])?(?:-\d+|$)|border$|opacity-|shadow|overflow-hidden|overflow-clip|hidden$|z-|-?translate-|-?rotate-|scale-|elevation-|ring|outline-(?!none))/;

/** "static" | "conditional" | "none" for one value expression. */
function classifyStyleExpression(node, ctx, inConditional = false) {
  if (!node) return "none";
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    return classifyStyleExpression(node.expression, ctx, inConditional);
  if (ts.isArrayLiteralExpression(node)) {
    return combine(
      node.elements.map((element) =>
        classifyStyleExpression(element, ctx, inConditional),
      ),
    );
  }
  if (ts.isObjectLiteralExpression(node)) {
    let result = "none";
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) {
        result = combine([result, classifyStyleExpression(property.expression, ctx, inConditional)]);
        continue;
      }
      if (!ts.isPropertyAssignment(property)) continue;
      const key = property.name.getText(ctx.sourceFile).replace(/["']/g, "");
      if (!STYLE_KEYS.has(key)) continue;
      const value = property.initializer;
      const neutral = neutralStyleValue(key, value, ctx);
      if (neutral === true) continue;
      if (neutral === "maybe" || inConditional) result = combine([result, "conditional"]);
      else result = combine([result, "static"]);
    }
    return result;
  }
  if (
    ts.isBinaryExpression(node) &&
    (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
      node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
      node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
  ) {
    const right = classifyStyleExpression(node.right, ctx, true);
    return right === "none" ? "none" : "conditional";
  }
  if (ts.isConditionalExpression(node)) {
    const a = classifyStyleExpression(node.whenTrue, ctx, inConditional);
    const b = classifyStyleExpression(node.whenFalse, ctx, inConditional);
    if (a === "static" && b === "static") return "static";
    if (a === "none" && b === "none") return "none";
    return "conditional";
  }
  if (ts.isPropertyAccessExpression(node)) {
    // styles.foo from StyleSheet.create in this file
    const object = node.expression.getText(ctx.sourceFile);
    const sheet = ctx.sheets.get(object);
    if (sheet) {
      const entry = sheet.get(node.name.getText(ctx.sourceFile));
      if (entry) return classifyStyleExpression(entry, ctx, inConditional);
      return "none";
    }
    return "unknown";
  }
  if (node.kind === ts.SyntaxKind.NullKeyword || node.kind === ts.SyntaxKind.FalseKeyword)
    return "none";
  if (ts.isIdentifier(node)) {
    if (node.text === "undefined") return "none";
    const local = ctx.constants.get(node.text);
    if (local) return classifyStyleExpression(local, ctx, inConditional);
    return "unknown";
  }
  if (ts.isCallExpression(node) || ts.isArrowFunction(node)) return "unknown";
  return "unknown";
}

/** true: never forms a view; false: always does; "maybe": depends on state. */
function neutralStyleValue(key, value, ctx) {
  const text = value.getText(ctx.sourceFile);
  if (ts.isConditionalExpression(value)) {
    const a = neutralStyleValue(key, value.whenTrue, ctx);
    const b = neutralStyleValue(key, value.whenFalse, ctx);
    if (a === true && b === true) return true;
    if (a === false && b === false) return false;
    return "maybe";
  }
  if (key === "opacity") return /^1(\.0+)?$/.test(text) ? true : ts.isNumericLiteral(value) ? false : "maybe";
  if (key === "overflow") return /^["'](visible)["']$/.test(text) ? true : /^["'](hidden|scroll)["']$/.test(text) ? false : "maybe";
  if (key === "display") return /^["'](flex|contents)["']$/.test(text) ? true : text.includes("none") && ts.isStringLiteral(value) ? false : "maybe";
  if (key === "backgroundColor") {
    if (/^["']transparent["']$/.test(text) || text === "undefined") return true;
    if (ts.isStringLiteral(value)) return false;
    return false; // theme colors are always meaningful
  }
  if (key === "zIndex") return false;
  if (/Width$/.test(key)) {
    if (ts.isNumericLiteral(value)) return Number(value.text) === 0 ? false : false; // any defined border forms a view
    return false;
  }
  if (key === "transform") return ts.isArrayLiteralExpression(value) && value.elements.length === 0 ? true : false;
  if (text === "undefined") return true;
  return false;
}

function combine(results) {
  if (results.includes("static")) return "static";
  if (results.includes("conditional")) return "conditional";
  if (results.includes("unknown")) return "unknown";
  return "none";
}

function classifyClassName(initializer, ctx) {
  if (!initializer) return "none";
  let expression = initializer;
  if (ts.isJsxExpression(expression)) expression = expression.expression;
  if (!expression) return "none";
  return classifyClassExpression(expression);
}

const classFormsView = (text) =>
  text.split(/\s+/).filter(Boolean).some((cls) => CLASS_FORMS_VIEW.test(cls));

/** "static" | "none" | "conditional" | "unknown" for a className expression. */
function classifyClassExpression(expression) {
  if (ts.isParenthesizedExpression(expression))
    return classifyClassExpression(expression.expression);
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression))
    return classFormsView(expression.text) ? "static" : "none";
  if (ts.isTemplateExpression(expression)) {
    const staticText = [expression.head.text, ...expression.templateSpans.map((span) => span.literal.text)].join(" ");
    if (classFormsView(staticText)) return "static";
    const parts = expression.templateSpans.map((span) => classifyClassExpression(span.expression));
    if (parts.includes("static")) return "static";
    if (parts.includes("conditional")) return "conditional";
    if (parts.includes("unknown")) return "unknown";
    return "none";
  }
  if (ts.isConditionalExpression(expression)) {
    const a = classifyClassExpression(expression.whenTrue);
    const b = classifyClassExpression(expression.whenFalse);
    if (a === b) return a;
    if (a === "unknown" || b === "unknown") return "unknown";
    return "conditional";
  }
  if (
    ts.isBinaryExpression(expression) &&
    (expression.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
      expression.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    const right = classifyClassExpression(expression.right);
    return right === "none" ? "none" : "conditional";
  }
  return "unknown";
}

function collectContext(sourceFile) {
  const sheets = new Map();
  const constants = new Map();
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isIdentifier(node.name)) {
      const init = node.initializer;
      if (
        ts.isCallExpression(init) &&
        init.expression.getText(sourceFile) === "StyleSheet.create" &&
        init.arguments[0] &&
        ts.isObjectLiteralExpression(init.arguments[0])
      ) {
        const entries = new Map();
        for (const property of init.arguments[0].properties)
          if (ts.isPropertyAssignment(property))
            entries.set(property.name.getText(sourceFile), property.initializer);
        sheets.set(node.name.text, entries);
      } else if (ts.isObjectLiteralExpression(init) && node.parent.flags & ts.NodeFlags.Const) {
        constants.set(node.name.text, init);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { sheets, constants, sourceFile };
}

function plainViewNames(sourceFile) {
  const names = new Set();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    if (statement.moduleSpecifier.text !== "react-native") continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      const imported = (element.propertyName ?? element.name).text;
      if (imported === "View") names.add(element.name.text);
    }
  }
  return names;
}

function auditFile(file) {
  const text = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const views = plainViewNames(sourceFile);
  if (!views.size) return [];
  const ctx = collectContext(sourceFile);
  const findings = [];
  const visit = (node) => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && views.has(node.tagName.getText(sourceFile))) {
      let staticForms = false;
      const reasons = [];
      let hasSpread = false;
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) {
          hasSpread = true;
          continue;
        }
        const name = attribute.name.getText(sourceFile);
        const init = attribute.initializer;
        const expression = init && ts.isJsxExpression(init) ? init.expression : init;
        const literal = !init || ts.isStringLiteral(init) || (expression && (ts.isStringLiteral(expression) || expression.kind === ts.SyntaxKind.TrueKeyword || expression.kind === ts.SyntaxKind.FalseKeyword || ts.isNumericLiteral(expression)));
        if (name === "collapsable") {
          if (expression && expression.kind === ts.SyntaxKind.FalseKeyword) staticForms = true;
          else reasons.push("collapsable={expression}");
          continue;
        }
        if (/^on[A-Z]/.test(name)) {
          if (expression && (ts.isConditionalExpression(expression) || (ts.isBinaryExpression(expression)))) reasons.push(`${name} is conditional`);
          else staticForms = true;
          continue;
        }
        if (name === "pointerEvents") {
          if (literal) {
            if (/none|box-only/.test(init.getText(sourceFile))) staticForms = true;
          } else reasons.push("pointerEvents toggles");
          continue;
        }
        if (name === "accessible") {
          if (!init || (expression && expression.kind === ts.SyntaxKind.TrueKeyword)) staticForms = true;
          else if (!(expression && expression.kind === ts.SyntaxKind.FalseKeyword)) reasons.push("accessible toggles");
          continue;
        }
        if (name === "importantForAccessibility") {
          if (literal) {
            if (!/"auto"/.test(init.getText(sourceFile))) staticForms = true;
          } else reasons.push("importantForAccessibility toggles");
          continue;
        }
        if (FLATTEN_PROPS.has(name)) {
          if (literal) {
            if (!(expression && expression.kind === ts.SyntaxKind.FalseKeyword)) staticForms = true;
          } else reasons.push(`${name} toggles`);
          continue;
        }
        if (name === "style") {
          const result = classifyStyleExpression(expression, ctx);
          if (result === "static") staticForms = true;
          else if (result === "conditional") reasons.push("style has conditional visual props");
          else if (result === "unknown") reasons.push("style is dynamic (unresolved)");
          continue;
        }
        if (name === "className") {
          const result = classifyClassName(init, ctx);
          if (result === "static") staticForms = true;
          else if (result === "conditional") reasons.push("className has conditional visual classes");
          else if (result === "unknown") reasons.push("className is dynamic (unresolved)");
        }
      }
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      const above = sourceFile.text.split("\n").slice(Math.max(0, line - 3), line).join("\n");
      const waived = /flattening-audit:\s*\S/.test(above);
      if (!staticForms && !hasSpread && reasons.length && !waived) {
        findings.push({
          file: path.relative(root, file),
          line: line + 1,
          reasons: [...new Set(reasons)],
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return findings;
}

function walk(directory, files = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

function auditViewFlattening() {
  return walk(srcRoot).flatMap(auditFile);
}

module.exports = { auditViewFlattening, auditFile };

if (require.main === module) {
  const findings = auditViewFlattening();
  if (process.argv.includes("--json")) console.log(JSON.stringify(findings, null, 2));
  else
    for (const finding of findings)
      console.log(`${finding.file}:${finding.line}  ${finding.reasons.join("; ")}`);
  console.error(`${findings.length} state-dependent View(s)`);
  process.exitCode = findings.length ? 1 : 0;
}
