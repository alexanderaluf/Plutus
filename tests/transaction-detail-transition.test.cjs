const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");

const source = fs.readFileSync(
  path.join(__dirname, "../src/features/transactions/transaction-detail-sheet.tsx"),
  "utf8",
);
const constant = (name) => Number(source.match(new RegExp(`const ${name} = (\\d+);`))[1]);

test("details ⇄ delete stays under one second each way", () => {
  const resizeStart = constant("SHEET_RESIZE_DELAY_MS");
  const resizeEnd = resizeStart + constant("SHEET_RESIZE_MS");
  const fadeInStart = resizeStart + constant("SHEET_RESIZE_MS") - constant("CONTENT_OVERLAP_MS");
  const total = Math.max(resizeEnd, fadeInStart + constant("CONTENT_FADE_IN_MS"));
  assert.ok(total <= 1000, `transition takes ${total} ms`);
  assert.ok(total >= 400, "long enough to read as smooth, not a jump");
  // The old content is gone (faded out) before the new one is mounted.
  assert.ok(constant("CONTENT_FADE_OUT_MS") < constant("SHEET_RESIZE_MS") - constant("CONTENT_OVERLAP_MS"));
  // It fades out within the first half of the resize.
  assert.ok(constant("CONTENT_FADE_OUT_MS") <= constant("SHEET_RESIZE_MS") / 2);
});

test("the transition runs in order: fade out, resize the empty sheet, fade in", () => {
  const body = source.slice(source.indexOf("function switchContent"), source.indexOf("function requestDelete"));
  const fadeOut = body.indexOf("withTiming(0");
  const resize = body.indexOf("setSheetFitsDelete(toDelete)");
  const mount = body.indexOf("setDeleteConfirmationVisible(toDelete)");
  const fadeIn = body.indexOf("withTiming(1");
  assert.ok(fadeOut > -1 && resize > fadeOut, "fade-out and resize start together");
  assert.match(body, /later\(\(\) => \{\s*setSheetFitsDelete\(toDelete\);[\s\S]*\}, SHEET_RESIZE_DELAY_MS\);/, "the resize starts at once, not after the fade-out");
  assert.ok(mount > resize, "the new content mounts after the resize");
  assert.ok(fadeIn > mount, "the new content fades in last");
  assert.match(body, /if \(transitioning\.current \|\| busy\) return;/, "double taps are ignored");
  // Size and content are separate states, so the sheet resizes while empty.
  assert.match(source, /\{\.\.\.sheetSize\(sheetFitsDelete, isTransitioning\)\}/);
  assert.match(source, /pointerEvents=\{isTransitioning \? "none" : "auto"\}/);
  // Android slides between snap points with a timed curve after the fade-out.
  const resizeStep = body.slice(body.indexOf("setSheetFitsDelete(toDelete)"));
  assert.match(resizeStep, /if \(IS_ANDROID\)\s*sheetRef\.current\?\.snapToIndex\(\s*toDelete \? DELETE_INDEX : DETAILS_INDEX,\s*resizeAnimation,/);
  // The old simultaneous cross-fade is gone.
  assert.doesNotMatch(source, /entering=\{FadeIn/);
  assert.doesNotMatch(source, /exiting=\{FadeOut/);
});

test("cancel uses the same transition back", () => {
  assert.match(source, /function cancelDelete\(\) \{\s*if \(busy\) return;\s*switchContent\(false\);/);
  assert.match(source, /function requestDelete\(\) \{\s*switchContent\(true\);/);
});

test("every sheet button label stays on one line and scales to fit", () => {
  const labels = source.match(/<Button\.Label[\s\S]*?>/g);
  assert.equal(labels.length, 5);
  for (const label of labels) assert.match(label, /\{\.\.\.ONE_LINE_LABEL\}/);
  assert.match(source, /numberOfLines: 1,\s*adjustsFontSizeToFit: true,\s*minimumFontScale: 0\.7,/);
  // The three actions share the row equally.
  const row = source.slice(source.indexOf("Edit is the likely next step"));
  assert.equal((row.match(/className="flex-1 px-3"/g) ?? []).length, 3);
  assert.doesNotMatch(row, /flex-\[1\.3\]/);
});

test("the sheet never changes its own height mid-transition (no floating / jumping sheet)", () => {
  const sizing = source.slice(source.indexOf("function sheetSize"), source.indexOf("const ONE_LINE_LABEL"));
  // Android: Gorhom sizes its container to the largest snap point, so the
  // snap points must never change — both sizes always registered.
  assert.match(sizing, /if \(IS_ANDROID\) return \{ snapPoints: SHEET_SNAP_POINTS, index: DETAILS_INDEX \};/);
  assert.match(source, /const SHEET_SNAP_POINTS = \["38%", "85%"\];/);
  // iOS: both detents during the transition, the selection moves between them.
  assert.match(sizing, /if \(transitioning\)\s*return \{\s*snapPoints: SHEET_SNAP_POINTS,\s*index: fitsDelete \? DELETE_INDEX : DETAILS_INDEX,/);
  const ios = fs.readFileSync(path.join(__dirname, "../src/shared/ui/app-bottom-sheet.ios.tsx"), "utf8");
  assert.match(ios, /selection:\s*detents\[Math\.min\(detents\.length - 1, Math\.max\(0, index \?\? 0\)\)\]/);
  // Android opens at the tall size and drags cannot strand either content.
  assert.match(source, /useBottomSheetInitialPositionFix\(isOpen, IS_ANDROID \? DETAILS_INDEX : 0\)/);
  assert.match(source, /if \(!deleteConfirmationVisible && index === DELETE_INDEX\) close\(\);/);
});

test("Android resizes with the iOS sheet motion and the content arrives during its glide", () => {
  // A critically damped spring, like UIKit sheet detents: no overshoot.
  assert.match(
    source,
    /const SHEET_RESIZE_SPRING = \{\s*duration: 450,\s*dampingRatio: 1,\s*overshootClamping: true,\s*\} as const;/,
  );
  assert.match(source, /useBottomSheetSpringConfigs\(/);
  // The spring settles in ~1.5× its perceptual duration: the fade timers' SHEET_RESIZE_MS.
  const spring = Number(source.match(/duration: (\d+),\s*dampingRatio: 1/)[1]);
  assert.ok(Math.abs(spring * 1.5 - constant("SHEET_RESIZE_MS")) <= 50);
  // The content starts fading in 400 ms before the resize ends (~300 ms in).
  assert.equal(constant("SHEET_RESIZE_MS"), 700);
  assert.equal(constant("CONTENT_OVERLAP_MS"), 400);
  assert.match(source, /SHEET_RESIZE_MS - CONTENT_OVERLAP_MS/, "fade-in starts during the glide");
  // Both platforms run the same timeline (only the resize itself differs).
  assert.doesNotMatch(source, /Easing\.bezier\(0\.87/);
});

test("on Cancel the confirmation stays still while the sheet grows around it", () => {
  const body = source.slice(source.indexOf("function switchContent"), source.indexOf("// Step 3"));
  // Android: pinned against Gorhom's live position from the moment Cancel is pressed.
  assert.match(source, /animatedPosition=\{sheetPosition\}/);
  assert.match(body, /\} else \{[\s\S]*freezeDeleteArea\.current = true;\s*if \(IS_ANDROID\) deleteAnchor\.set\(sheetPosition\.get\(\)\);/);
  assert.match(source, /translateY: IS_ANDROID && anchor >= 0 \? anchor - sheetPosition\.get\(\) : 0/);
  // The pin is released only once the confirmation is invisible.
  assert.match(body, /if \(!toDelete\) deleteAnchor\.set\(-1\);\s*setDeleteConfirmationVisible\(toDelete\);/);
  // iOS: anchored to the sheet's bottom with its resting height (frozen on Cancel).
  assert.match(source, /justifyContent: IS_ANDROID \? "flex-start" : "flex-end"/);
  assert.match(source, /if \(IS_ANDROID \|\| freezeDeleteArea\.current\) return;/);
  assert.match(source, /deleteAreaHeight !== null\s*\? \{ height: deleteAreaHeight \}/);
});
