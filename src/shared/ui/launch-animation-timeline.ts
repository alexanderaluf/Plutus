/**
 * Choreography of the 1-second launch animation: the Plutus cameo is
 * "minted" into a gold coin. Pure and dependency-free so it can run as a
 * Reanimated worklet on the UI thread and be unit tested in Node.
 *
 * Geometry is in the coordinates of the splash image
 * (assets/icons-android/splash-icon-light.png, 1024×1024): the black
 * medallion is centred at (512, 512) with a radius of 343.
 *
 * Frame 0 must be pixel-identical to the native splash screen (app.json
 * `expo-splash-screen` → imageWidth 100, centred, background #DCE7E0) so the
 * hand-over from the native splash is invisible.
 */

export const LAUNCH_ANIMATION_MS = 1000;
/** Native splash image width (pt / dp), from app.json `imageWidth`. */
export const NATIVE_IMAGE_SIZE = 100;
/** The SVG is drawn at this size and scaled down, so it stays sharp when it grows. */
export const LAUNCH_SVG_SIZE = 200;
/** Background of the native splash screen (black on iOS and Android, both themes). */
export const LAUNCH_BACKGROUND = "#000000";
/** Pre-rendered layers (scripts/generate-launch-assets.cjs). */
export const RIM_SEGMENTS = 12;
export const SHEEN_FRAMES = 6;
/**
 * Progress at which the app's screens are mounted under the coin. Mounting a
 * whole screen blocks the UI thread for a moment, so it happens after the
 * coin is fully minted and only the fade-out remains; the fade waits until
 * the screens have committed.
 */
export const MOUNT_APP_AT = 0.86;

export const COIN = {
  cx: 512,
  cy: 512,
  discRadius: 343,
  /** Gold bezel drawn around the medallion. */
  rimRadius: 360,
  /** Milled (reeded) edge, like the rim of a minted coin. */
  reedRadius: 378,
} as const;

/** Where light catches the relief: the two rim studs and the laurel tip. */
export const GLINTS = [
  { x: 691, y: 531, start: 0.55 },
  { x: 624, y: 298, start: 0.63 },
  { x: 333, y: 495, start: 0.71 },
] as const;

/** 0 before `from`, 1 after `to`, linear in between. */
export function segment(t: number, from: number, to: number) {
  "worklet";
  if (t <= from) return 0;
  if (t >= to) return 1;
  return (t - from) / (to - from);
}

export function easeOutCubic(x: number) {
  "worklet";
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutSine(x: number) {
  "worklet";
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

/** 0 → 1 → 0 over x in [0, 1]. */
export function bell(x: number) {
  "worklet";
  if (x <= 0 || x >= 1) return 0;
  return Math.sin(Math.PI * x);
}

/** Smooth (sine-eased) interpolation through keyframes. */
export function keyframes(t: number, times: readonly number[], values: readonly number[]) {
  "worklet";
  if (t <= times[0]) return values[0];
  for (let i = 1; i < times.length; i++) {
    if (t <= times[i]) {
      const local = easeInOutSine(segment(t, times[i - 1], times[i]));
      return values[i - 1] + (values[i] - values[i - 1]) * local;
    }
  }
  return values[values.length - 1];
}

export type LaunchFrame = {
  /** Scale of the LAUNCH_SVG_SIZE drawing (0.5 = native splash size). */
  scale: number;
  /** Coin turn around its vertical axis, in degrees. */
  rotateY: number;
  /** Gold bezel drawn so far, 0–1. */
  rim: number;
  /** Milled edge opacity, 0–1. */
  reed: number;
  /** Engraving turned to gold, 0–1. */
  gold: number;
  /** Light sweep position across the coin, 0–1 (only visible inside 0 < x < 1). */
  sheen: number;
  /** Warm glow behind the coin, 0–1. */
  halo: number;
  /** Glint strengths, one per GLINTS entry, 0–1. */
  glints: [number, number, number];
  /** Opacity of the whole launch screen, 1 → 0 at the end. */
  opacity: number;
};

/** The launch animation at progress t (0–1). */
export function launchFrame(t: number): LaunchFrame {
  "worklet";
  const start = NATIVE_IMAGE_SIZE / LAUNCH_SVG_SIZE;
  // The coin rises towards the viewer, then settles.
  const grow = easeOutCubic(segment(t, 0, 0.5));
  const settle = easeInOutSine(segment(t, 0.5, 1));
  const scale = start + (0.9 - start) * grow + 0.06 * settle;
  // A turn that catches the light, overshoots and settles flat.
  const rotateY = keyframes(t, [0, 0.2, 0.48, 0.78], [0, -26, 9, 0]);
  return {
    scale,
    rotateY,
    rim: easeInOutSine(segment(t, 0.04, 0.42)),
    reed: segment(t, 0.3, 0.5),
    gold: easeInOutSine(segment(t, 0.15, 0.55)),
    sheen: segment(t, 0.42, 0.86),
    halo: 0.55 * bell(segment(t, 0.18, 0.96)),
    glints: [
      bell(segment(t, GLINTS[0].start, GLINTS[0].start + 0.2)),
      bell(segment(t, GLINTS[1].start, GLINTS[1].start + 0.2)),
      bell(segment(t, GLINTS[2].start, GLINTS[2].start + 0.2)),
    ],
    opacity: 1 - easeInOutSine(segment(t, 0.86, 1)),
  };
}

/** Opacity of bezel segment `index` (clockwise from the top) for rim progress 0–1. */
export function rimSegmentOpacity(rim: number, index: number) {
  "worklet";
  return Math.min(1, Math.max(0, rim * RIM_SEGMENTS - index));
}

/**
 * Opacity of light-sweep frame `index` for sweep progress 0–1. Neighbouring
 * frames cross-fade, so the band appears to glide across the relief.
 */
export function sheenFrameOpacity(sheen: number, index: number) {
  "worklet";
  if (sheen <= 0 || sheen >= 1) return 0;
  const position = sheen * SHEEN_FRAMES - 0.5;
  return Math.max(0, 1 - Math.abs(position - index));
}
