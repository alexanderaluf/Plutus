import { Easing as NativeEasing } from "react-native";
import { Easing } from "react-native-reanimated";

/**
 * The one motion curve of the app: a gentle start, a quick middle and a long,
 * soft landing. Every navigation transition (stack pushes and pops, pages
 * growing from an icon, the tab pager, the navbar pill, the chat sidebar) uses
 * it, so the whole app moves with the same rhythm.
 */
export const MOTION_CURVE = [0.45, 0, 0.2, 1] as const;

/** The curve for Reanimated (`withTiming`) animations. */
export const motionEasing = Easing.bezier(...MOTION_CURVE);

/** The curve for React Native `Animated` (the JS stack's transition specs). */
export const nativeMotionEasing = NativeEasing.bezier(...MOTION_CURVE);

/**
 * Durations, in milliseconds. Page transitions run on critically damped
 * springs (see stack-transitions.ts); for them the value is the time to
 * cover 99% of the way.
 */
export const MOTION_DURATION = {
  /** Tab pages sliding past each other, and the navbar pill with them. */
  tab: 340,
  /** A page sliding in from the edge. */
  push: 420,
  /** A page lifting off and sliding away on back. */
  pop: 440,
  /** A page growing out of the icon it was opened from. */
  grow: 460,
  /** A page shrinking back into its icon: quick, so it never lingers. */
  shrink: 340,
  /** The chat sidebar opening or closing. */
  sidebar: 360,
  /** The cross-fade that replaces every transition under Reduce Motion. */
  reduced: 150,
} as const;

/** Distances, scales and radii shared by the transitions. */
export const MOTION_SHAPE = {
  /** How dark the page underneath gets while another page covers it. */
  dim: 0.28,
  /** How dark the page underneath gets while a page grows over it. */
  growDim: 0.2,
  /**
   * Scale range of a page lifting off on back (the "predictive back" look).
   * Within it, the page shrinks to sit between the top and bottom safe areas.
   */
  backScaleMin: 0.86,
  backScaleMax: 0.93,
  /** How far a lifted page drifts towards its exit, as a share of the width. */
  backDrift: 0.06,
  /** Corner radius of a page on its way back, before scaling. */
  backRadius: 28,
  /** Space between two tab pages while they slide past each other. */
  pageGap: 12,
  /** Corner radius of the chat page while the sidebar is open. */
  sidebarRadius: 24,
  /** How far sidebar items travel while they fade in. */
  sidebarParallax: 24,
  /**
   * How much later (as a share of the sidebar's progress) each sidebar item
   * starts fading in, so the items arrive one after another, also mid-swipe.
   */
  sidebarItemLag: 0.08,
} as const;
