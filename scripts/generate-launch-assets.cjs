#!/usr/bin/env node
/**
 * Renders the launch animation layers (assets/launch/*.png) from the Plutus
 * splash artwork. Run after changing the artwork or the coin design:
 *
 *   node scripts/generate-launch-assets.cjs
 *
 * Why pre-rendered PNGs: animating react-native-svg props (masks, strokes,
 * gradients) from Reanimated did not reach the native SVG view in Android
 * release builds. The app therefore animates only View opacity/transform
 * over these static layers, which works on both platforms and costs almost
 * nothing per frame. Geometry is in the 1024×1024 splash image space and
 * must match src/shared/ui/launch-animation-timeline.ts (COIN, SHEEN_FRAMES,
 * RIM_SEGMENTS).
 */
const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");

const root = path.resolve(__dirname, "..");
const out = path.join(root, "assets/launch");
const SIZE = 640; // px; the coin is drawn at up to ~200pt on a ~3x screen
const CX = 512;
const CY = 512;
const DISC = 343;
const RIM = 360;
const REED = 378;
const SHEEN_FRAMES = 6;
const RIM_SEGMENTS = 12;

const artwork = `data:image/png;base64,${fs
  .readFileSync(path.join(root, "assets/icons-android/splash-icon-light.png"))
  .toString("base64")}`;

const GOLD = `<linearGradient id="gold" x1="170" y1="160" x2="860" y2="870" gradientUnits="userSpaceOnUse">
  <stop offset="0" stop-color="#6B4A12"/><stop offset="0.24" stop-color="#C9972E"/>
  <stop offset="0.43" stop-color="#FFF1B8"/><stop offset="0.58" stop-color="#E2B24C"/>
  <stop offset="0.8" stop-color="#8C6418"/><stop offset="1" stop-color="#F3D27A"/>
</linearGradient>`;
const ENGRAVING = `<mask id="engraving" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
  <image href="${artwork}" x="0" y="0" width="1024" height="1024"/>
</mask>`;

function render(name, defs, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs}</defs>${body}</svg>`;
  const png = new Resvg(svg, { fitTo: { mode: "width", value: SIZE } }).render().asPng();
  fs.writeFileSync(path.join(out, `${name}.png`), png);
  return png.length;
}

fs.mkdirSync(out, { recursive: true });
const sizes = {};

// Warm glow behind the coin.
sizes.halo = render(
  "launch-halo",
  `<radialGradient id="halo" cx="${CX}" cy="${CY}" r="512" gradientUnits="userSpaceOnUse">
     <stop offset="0.62" stop-color="#F8DA7A" stop-opacity="0.95"/>
     <stop offset="0.78" stop-color="#E6B548" stop-opacity="0.35"/>
     <stop offset="1" stop-color="#E6B548" stop-opacity="0"/>
   </radialGradient>`,
  `<circle cx="${CX}" cy="${CY}" r="512" fill="url(#halo)"/>`,
);

// The engraving as polished gold relief (only the white lines).
sizes.gold = render(
  "launch-gold",
  GOLD + ENGRAVING,
  `<g mask="url(#engraving)"><rect width="1024" height="1024" fill="url(#gold)"/></g>`,
);

// A light band crossing the relief, one image per position.
for (let k = 0; k < SHEEN_FRAMES; k++) {
  // Band centres cross the engraving (x ≈ 280–740) in even steps.
  const x = 280 + (460 / (SHEEN_FRAMES - 1)) * k - 110;
  sizes[`sheen-${k}`] = render(
    `launch-sheen-${k}`,
    ENGRAVING +
      `<linearGradient id="band" x1="0" y1="0" x2="1" y2="0">
         <stop offset="0" stop-color="#fff" stop-opacity="0"/>
         <stop offset="0.5" stop-color="#fff" stop-opacity="0.95"/>
         <stop offset="1" stop-color="#fff" stop-opacity="0"/>
       </linearGradient>`,
    `<g mask="url(#engraving)"><g transform="rotate(24 ${CX} ${CY})">
       <rect x="${x}" y="-320" width="220" height="1664" fill="url(#band)"/>
     </g></g>`,
  );
}

// Milled (reeded) coin edge.
sizes.reed = render(
  "launch-reed",
  GOLD,
  `<circle cx="${CX}" cy="${CY}" r="${REED}" fill="none" stroke="url(#gold)" stroke-width="12" stroke-dasharray="4 10"/>`,
);

// The gold bezel in segments, clockwise from the top, so it can "draw".
const circumference = 2 * Math.PI * RIM;
for (let i = 0; i < RIM_SEGMENTS; i++) {
  const length = circumference / RIM_SEGMENTS;
  // 1.5px of overlap hides seams between neighbouring segments.
  sizes[`rim-${i}`] = render(
    `launch-rim-${String(i).padStart(2, "0")}`,
    GOLD,
    `<circle cx="${CX}" cy="${CY}" r="${RIM}" fill="none" stroke="url(#gold)" stroke-width="16"
       stroke-dasharray="${length + 1.5} ${circumference}" stroke-dashoffset="${-length * i}"
       transform="rotate(-90 ${CX} ${CY})"/>`,
  );
}

const total = Object.values(sizes).reduce((sum, size) => sum + size, 0);
console.log(`${Object.keys(sizes).length} layers, ${(total / 1024).toFixed(0)} KB → ${path.relative(root, out)}`);
