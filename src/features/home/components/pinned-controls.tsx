import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Animated, StyleSheet } from "react-native";

import { PinnedControlsFade } from "@/shared/ui/safe-area-gradients";

/** Far enough above the screen that nothing of the controls shows. */
const PARKED = -600;
/** A hair of scroll, so the controls appear at once rather than slide in. */
const SNAP = 0.01;
/** Android rounds offsets to whole pixels, landing just short of `pinAt`. */
const ROUNDING = 1;
/** The scroll range over which one copy replaces the other. */
const swapRange = (pinAt: number) => [
  pinAt - ROUNDING - SNAP,
  pinAt - ROUNDING,
];

type PinProps = {
  scrollY: Animated.Value;
  /** Scroll offset at which the controls pin; null until it is measured. */
  pinAt: number | null;
  children: ReactNode;
};

/**
 * Whether the page is scrolled past `pinAt`, as JavaScript knows it. It lags
 * behind a fast scroll, so use it only for touches and screen readers, never
 * to decide what is drawn.
 */
function usePinned(scrollY: Animated.Value, pinAt: number | null) {
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (pinAt === null) return;
    let previous: boolean | undefined;
    const listener = scrollY.addListener(({ value }) => {
      const next = value >= pinAt - ROUNDING;
      if (next === previous) return;
      previous = next;
      setPinned(next);
    });
    return () => scrollY.removeListener(listener);
  }, [pinAt, scrollY]);
  return pinned;
}

/**
 * The copy of the controls that stays below the status bar.
 *
 * It is always mounted and parked above the screen; the scroll position brings
 * it into place on the UI thread, on the very frame the page passes `pinAt`.
 * Mounting it from a JavaScript scroll listener instead made it appear late on
 * Android, where that thread is busy rendering rows while scrolling.
 */
export function PinnedControls({
  scrollY,
  pinAt,
  top,
  children,
}: PinProps & { top: number }) {
  const pinned = usePinned(scrollY, pinAt);
  const translateY = useMemo(
    () =>
      pinAt === null
        ? PARKED
        : scrollY.interpolate({
            inputRange: swapRange(pinAt),
            outputRange: [PARKED, 0],
            extrapolate: "clamp",
          }),
    [pinAt, scrollY],
  );
  return (
    <Animated.View
      collapsable={false}
      pointerEvents="box-none"
      accessibilityElementsHidden={!pinned}
      importantForAccessibility={pinned ? "auto" : "no-hide-descendants"}
      style={[styles.dock, { top, transform: [{ translateY }] }]}
    >
      <PinnedControlsFade top={top} />
      {children}
    </Animated.View>
  );
}

/** The copy that scrolls with the page, replaced by the pinned one. */
export function ScrollingControls({ scrollY, pinAt, children }: PinProps) {
  const pinned = usePinned(scrollY, pinAt);
  const opacity = useMemo(
    () =>
      pinAt === null
        ? 1
        : scrollY.interpolate({
            inputRange: swapRange(pinAt),
            outputRange: [1, 0],
            extrapolate: "clamp",
          }),
    [pinAt, scrollY],
  );
  return (
    <Animated.View
      // Toggling pointerEvents flips whether Fabric can flatten this view
      // (docs/android-mount-crash-safety.md).
      collapsable={false}
      pointerEvents={pinned ? "none" : "auto"}
      accessibilityElementsHidden={pinned}
      importantForAccessibility={pinned ? "no-hide-descendants" : "auto"}
      style={{ opacity }}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Spans the screen, so the controls' shadows are never cut off.
  dock: {
    left: 0,
    paddingBottom: 32,
    // The page's own gutter: both copies line up exactly when one takes over.
    paddingHorizontal: 20,
    position: "absolute",
    right: 0,
    zIndex: 20,
  },
});
