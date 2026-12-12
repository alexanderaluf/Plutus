import { Animated, type StyleProp, type ViewStyle } from "react-native";
import type {
  StackCardInterpolationProps,
  StackCardStyleInterpolator,
  StackNavigationOptions,
} from "expo-router/js-stack";

import { MOTION_DURATION, MOTION_SHAPE } from "@/shared/motion/motion-tokens";
import { isReduceMotionEnabled } from "@/shared/motion/reduced-motion";
import {
  claimTransitionOrigin,
  type TransitionOrigin,
} from "@/shared/motion/transition-origin";

import {
  CARD_RING_WIDTH,
  renderStackCardOverlay,
  type StackCardOverlayValues,
} from "./stack-card-overlay";

const { add, multiply, subtract } = Animated;

/** Edge strip (dp) where a horizontal swipe starts going back. */
const BACK_GESTURE_EDGE = 40;
/**
 * Routes whose own start-edge swipe would compete with going back: the AI
 * chat opens its sidebar from that edge. Back stays on the button, the back
 * key and the system gesture.
 */
const OWN_EDGE_SWIPE_ROUTES: ReadonlySet<string> = new Set(["ai"]);
/** Smallest and largest starting scale of a page growing from an icon. */
const MIN_GROW_SCALE = 0.06;
const MAX_GROW_SCALE = 0.6;
/** Smallest safe-area inset the lifted page keeps from the screen edges. */
const MIN_LIFT_INSET = 16;

/**
 * Going back, in progress terms (1 = page in place, 0 = gone): the page
 * shrinks and rounds while progress falls to `LIFT_DONE`, drifts slightly
 * until `SLIDE_FROM`, then slides away to the edge.
 */
const LIFT_DONE = 0.8;
const SLIDE_FROM = 0.55;
/**
 * A critically damped spring spends a long time on its last few percent.
 * Pages treat the outer `ARRIVED` of progress as arrived, so they land
 * crisply instead of crawling (or hanging over an icon) through that tail.
 */
const ARRIVED = 0.02;
/** A page shrinking into its icon fades out over this stretch of progress. */
const ICON_FADE: [number, number] = [ARRIVED + 0.01, 0.16];

type Progress = StackCardInterpolationProps["current"]["progress"];
type TransitionSpec = NonNullable<
  StackNavigationOptions["transitionSpec"]
>["open"];

/** ωt at which a critically damped spring has covered 99% of its way. */
const SETTLED_99 = 6.64;

/**
 * A critically damped spring that covers 99% of its way in `settleMs`.
 *
 * Page transitions are springs, not timing curves, because of weak phones.
 * React Native's native `timing` driver picks each frame from the wall clock:
 * when the UI thread stalls (a heavy page mounting), it skips to the end and
 * the new page just appears. Native springs (Android and iOS) advance at most
 * 64 ms per frame, so a stall only pauses the motion. Critically damped, from
 * rest, it starts with zero speed, speeds up, and lands softly without
 * overshoot; a released swipe hands its speed over.
 */
export function settleSpring(settleMs: number): TransitionSpec {
  const omega = SETTLED_99 / (settleMs / 1000);
  return {
    animation: "spring",
    config: {
      stiffness: omega * omega,
      damping: 2 * omega,
      mass: 1,
      overshootClamping: true,
      // At rest once the page has visibly arrived (see ARRIVED).
      restDisplacementThreshold: ARRIVED / 2,
      restSpeedThreshold: 0.2,
    },
  };
}

const SLIDE_SPEC = {
  open: settleSpring(MOTION_DURATION.push),
  close: settleSpring(MOTION_DURATION.pop),
};
const GROW_SPEC = {
  open: settleSpring(MOTION_DURATION.grow),
  close: settleSpring(MOTION_DURATION.shrink),
};
const REDUCED_SPEC: { open: TransitionSpec; close: TransitionSpec } = {
  open: { animation: "timing", config: { duration: MOTION_DURATION.reduced } },
  close: { animation: "timing", config: { duration: MOTION_DURATION.reduced } },
};

const clamp = (progress: Progress, inputRange: number[], outputRange: number[]) =>
  progress.interpolate({ inputRange, outputRange, extrapolate: "clamp" });

/** Progress with the spring's slow tail at both ends trimmed (ARRIVED). */
const arrived = (progress: Progress) =>
  clamp(progress, [ARRIVED, 1 - ARRIVED], [0, 1]);

/** The overlay's values travel in its `style` (see stack-card-overlay.tsx). */
const overlay = (values: StackCardOverlayValues) =>
  values as unknown as Animated.WithAnimatedValue<StyleProp<ViewStyle>>;

/**
 * 1 while the page is going back (closing, or following a back swipe), 0 while
 * it opens.
 */
function backMode({ closing, swiping }: StackCardInterpolationProps) {
  return add(closing, swiping).interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
}

/**
 * Scale and vertical shift that fit a lifted page between the top and bottom
 * safe areas (status bar and navigation bar), within the allowed scale range.
 */
export function backLift(
  screen: { height: number },
  insets: { top: number; bottom: number },
) {
  const top = Math.max(insets.top, MIN_LIFT_INSET);
  const bottom = Math.max(insets.bottom, MIN_LIFT_INSET);
  const fit = screen.height > 0 ? (screen.height - top - bottom) / screen.height : 1;
  return {
    scale: Math.min(
      MOTION_SHAPE.backScaleMax,
      Math.max(MOTION_SHAPE.backScaleMin, fit),
    ),
    shiftY: (top - bottom) / 2,
  };
}

/**
 * Opening: the page slides in from the edge over the current one, which stays
 * in place and dims.
 *
 * Back (the reference design): the page lifts off first. It shrinks to sit
 * between the top and bottom safe areas, rounds its corners and gains a
 * hairline ring, as if lying on the previous page, and drifts a little
 * towards the edge. Then it slides away, uncovering the previous page, which
 * brightens. A back swipe drives the same path with the finger.
 *
 * Every animated value is a transform, an opacity or the corner radius, all
 * run by the native driver: no layout, no redraw of the page. RTL mirrors
 * through `inverted`, like React Navigation's own interpolators.
 */
export const forSlide: StackCardStyleInterpolator = (props) => {
  const { current, inverted, insets, layouts } = props;
  const { width } = layouts.screen;
  const progress = arrived(current.progress);
  const back = backMode(props);
  const lift = backLift(layouts.screen, insets);

  const openX = clamp(progress, [0, 1], [width, 0]);
  const backX = clamp(
    progress,
    [0, 0.15, 0.3, SLIDE_FROM, 1],
    [width, width * 0.85, width * 0.55, width * MOTION_SHAPE.backDrift, 0],
  );
  const translateX = multiply(
    add(openX, multiply(back, subtract(backX, openX))),
    inverted,
  );
  const scale = add(
    1,
    multiply(back, subtract(clamp(progress, [0, LIFT_DONE, 1], [lift.scale, lift.scale, 1]), 1)),
  );
  const translateY = multiply(
    back,
    clamp(progress, [0, LIFT_DONE, 1], [lift.shiftY, lift.shiftY, 0]),
  );
  const borderRadius = multiply(
    back,
    clamp(progress, [LIFT_DONE, 1], [MOTION_SHAPE.backRadius, 0]),
  );
  const transform = [{ translateX }, { translateY }, { scale }];

  return {
    cardStyle: { overflow: "hidden", borderRadius, transform },
    overlayStyle: overlay({
      dim: clamp(progress, [0, 1], [0, MOTION_SHAPE.dim]),
      ring: {
        opacity: multiply(back, clamp(progress, [LIFT_DONE, 1], [1, 0])),
        radius: add(borderRadius, CARD_RING_WIDTH),
        transform,
      },
    }),
  };
};

/**
 * Material container transform. The page starts as a small rounded card over
 * the icon it was opened from and grows, uniformly scaled, to fill the screen
 * while its centre travels to the screen centre. Closing runs the same path
 * backwards into the icon and fades out as it reaches it, so nothing is left
 * hanging over the icon.
 *
 * Only that last, tiny stretch fades (`ICON_FADE`): a translucent page is
 * blended offscreen, which is cheap while it is icon-sized and would be
 * costly on weak GPUs at full size. Opacity is 1 everywhere else, which
 * costs nothing.
 */
export function forContainerTransform(
  origin: TransitionOrigin,
): StackCardStyleInterpolator {
  return ({ current, layouts: { screen } }) => {
    const progress = arrived(current.progress);
    const dim = overlay({
      dim: clamp(progress, [0, 1], [0, MOTION_SHAPE.growDim]),
    });
    if (!(screen.width > 0 && screen.height > 0)) {
      return { overlayStyle: dim };
    }
    const startScale = Math.min(
      MAX_GROW_SCALE,
      Math.max(
        MIN_GROW_SCALE,
        Math.max(origin.width, origin.height) / screen.width,
      ),
    );
    const dx = origin.x + origin.width / 2 - screen.width / 2;
    const dy = origin.y + origin.height / 2 - screen.height / 2;
    return {
      cardStyle: {
        overflow: "hidden",
        // Radius applies before the scale, so half the width reads as a
        // rounded pill at the icon's size and as square corners at full size.
        borderRadius: clamp(progress, [0, 1], [screen.width / 2, 0]),
        opacity: current.progress.interpolate({
          inputRange: ICON_FADE,
          outputRange: [0, 1],
          extrapolate: "clamp",
        }),
        transform: [
          { translateX: clamp(progress, [0, 1], [dx, 0]) },
          { translateY: clamp(progress, [0, 1], [dy, 0]) },
          { scale: clamp(progress, [0, 1], [startScale, 1]) },
        ],
      },
      overlayStyle: dim,
    };
  };
}

/** Reduce Motion: every page change becomes a short cross-fade. */
export const forReducedMotion: StackCardStyleInterpolator = ({ current }) => ({
  cardStyle: { opacity: current.progress },
  overlayStyle: overlay({ dim: 0 }),
});

// One interpolator per route, so its identity (and the card's memoized
// styles) stays stable across renders.
const growInterpolators = new Map<string, StackCardStyleInterpolator>();

function growInterpolatorFor(routeKey: string, origin: TransitionOrigin) {
  let interpolator = growInterpolators.get(routeKey);
  if (!interpolator) {
    interpolator = forContainerTransform(origin);
    growInterpolators.set(routeKey, interpolator);
    if (growInterpolators.size > 64) {
      const oldest = growInterpolators.keys().next().value;
      if (oldest !== undefined) growInterpolators.delete(oldest);
    }
  }
  return interpolator;
}

/**
 * Screen options of the root JS stack. A route pushed right after
 * `navigateFromView` grows from that view; every other route slides in.
 */
export function rootScreenOptions({
  route,
}: {
  route: { key?: string; name?: string };
}): StackNavigationOptions {
  const origin = route.key ? claimTransitionOrigin(route.key) : null;
  const reduced = isReduceMotionEnabled();
  return {
    headerShown: false,
    gestureEnabled: !OWN_EDGE_SWIPE_ROUTES.has(route.name ?? ""),
    gestureDirection: "horizontal",
    gestureResponseDistance: BACK_GESTURE_EDGE,
    cardOverlayEnabled: true,
    cardOverlay: renderStackCardOverlay,
    cardShadowEnabled: false,
    cardStyleInterpolator: reduced
      ? forReducedMotion
      : origin && route.key
        ? growInterpolatorFor(route.key, origin)
        : forSlide,
    transitionSpec: reduced ? REDUCED_SPEC : origin ? GROW_SPEC : SLIDE_SPEC,
  };
}
