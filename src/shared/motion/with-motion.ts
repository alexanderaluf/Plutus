import {
  defineAnimation,
  type AnimationCallback,
} from "react-native-reanimated";

import { MOTION_CURVE } from "./motion-tokens";

/**
 * Longest step (ms) one frame may advance an animation. A UI thread that
 * stalls (a heavy mount, a slow phone) pauses the motion instead of skipping
 * it: the next frame moves on by at most about two 60 Hz frames, so the
 * whole curve is always shown. Phones that steadily run at 30 fps (33 ms per
 * frame) are not slowed down.
 */
export const MAX_FRAME_STEP_MS = 34;

const [X1, Y1, X2, Y2] = MOTION_CURVE;
// Polynomial coefficients of the cubic Bézier, for x(t) and y(t).
const CX = 3 * X1;
const BX = 3 * (X2 - X1) - CX;
const AX = 1 - CX - BX;
const CY = 3 * Y1;
const BY = 3 * (Y2 - Y1) - CY;
const AY = 1 - CY - BY;

/**
 * The motion curve as a plain worklet: y for a given x (elapsed share).
 * It runs on the UI thread every frame, so it must not close over anything
 * created on the JS thread; numbers only.
 */
export function motionCurve(x: number): number {
  "worklet";
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  // Newton's method on x(t) = x; the curve's slope never reaches zero.
  let t = x;
  for (let i = 0; i < 8; i++) {
    const error = ((AX * t + BX) * t + CX) * t - x;
    if (Math.abs(error) < 1e-6) break;
    const slope = (3 * AX * t + 2 * BX) * t + CX;
    if (Math.abs(slope) < 1e-6) break;
    t -= error / slope;
  }
  t = Math.min(1, Math.max(0, t));
  return ((AY * t + BY) * t + CY) * t;
}

type MotionAnimation = {
  toValue: number;
  current: number;
  startValue: number;
  elapsed: number;
  lastTimestamp: number;
  callback?: AnimationCallback;
  onFrame: (animation: MotionAnimation, now: number) => boolean;
  onStart: (animation: MotionAnimation, value: number, now: number) => void;
};

/**
 * `withTiming` with the app's motion curve, driven by a stall-proof clock.
 *
 * Reanimated's `withTiming` reads the wall clock, so a 300 ms stall on a weak
 * phone jumps straight to the end ("the animation started, then the page
 * just appeared"). This one advances by the frame time capped at
 * `MAX_FRAME_STEP_MS`. Reduce Motion is honoured by Reanimated (an animation
 * without its own setting follows the system and jumps to the end).
 *
 * `callback` runs on the UI thread, so it must be a worklet: mark it with a
 * "worklet" directive (Reanimated's Babel plugin only does that by itself for
 * its own functions), and reach JS through `runOnJS`.
 */
export function withMotion(
  toValue: number,
  duration: number,
  callback?: AnimationCallback,
): number {
  "worklet";
  // Typed like `withTiming`: an animation object stands in for its value.
  return defineAnimation<MotionAnimation>(toValue as never, () => {
    "worklet";
    function onFrame(animation: MotionAnimation, now: number) {
      "worklet";
      const step = Math.min(
        Math.max(now - animation.lastTimestamp, 0),
        MAX_FRAME_STEP_MS,
      );
      animation.lastTimestamp = now;
      animation.elapsed += step;
      if (animation.elapsed >= duration) {
        animation.current = animation.toValue;
        return true;
      }
      const progress = motionCurve(animation.elapsed / duration);
      animation.current =
        animation.startValue +
        (animation.toValue - animation.startValue) * progress;
      return false;
    }

    function onStart(animation: MotionAnimation, value: number, now: number) {
      "worklet";
      animation.startValue = value;
      animation.elapsed = 0;
      animation.lastTimestamp = now;
    }

    return {
      onFrame,
      onStart,
      toValue,
      current: toValue,
      startValue: 0,
      elapsed: 0,
      lastTimestamp: 0,
      callback,
    };
  }) as unknown as number;
}
