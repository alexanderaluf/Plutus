import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet } from "react-native";
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

import { MOTION_DURATION } from "@/shared/motion/motion-tokens";
import { withMotion } from "@/shared/motion/with-motion";

/**
 * Shared state of one tab switch. Each tab page reads it on the UI thread,
 * keyed by its own route name, so a page that is about to appear is already
 * off-screen before the commit that makes it visible.
 */
export type TabPagerValues = {
  /** 0 when the switch starts, 1 when the new page is in place. */
  progress: SharedValue<number>;
  /** +1: the new page enters from the right edge; -1: from the left edge. */
  direction: SharedValue<number>;
  /** Page width plus the gap between the two pages. */
  distance: SharedValue<number>;
  entering: SharedValue<string>;
  leaving: SharedValue<string>;
};

/**
 * Tab pages slide past each other like a pager (the reference design): the
 * new page pushes the old one out, both moving together.
 *
 * `prepare` runs before the switch; it keeps the old page visible as
 * `leavingRoute` and parks the new page off-screen. `start` runs after the
 * commit that shows the new page, so a heavy first mount never eats the
 * first frames of the slide. A switch during a slide finishes the old slide
 * at once and starts the new one from where the pages are.
 */
export function useTabPager() {
  const progress = useSharedValue(1);
  const direction = useSharedValue(1);
  const distance = useSharedValue(0);
  const entering = useSharedValue("");
  const leaving = useSharedValue("");
  const [leavingRoute, setLeavingRoute] = useState<string | null>(null);
  const transition = useRef(0);
  const pending = useRef<number | null>(null);

  const finish = useCallback((id: number) => {
    if (id !== transition.current) return;
    setLeavingRoute(null);
  }, []);

  // The old page stays parked off-screen until the commit that hides it;
  // releasing it earlier would snap it back into view behind the new page.
  useEffect(() => {
    if (leavingRoute === null) leaving.set("");
  }, [leaving, leavingRoute]);

  const prepare = useCallback(
    (fromRoute: string, toRoute: string, towardsEnd: boolean) => {
      transition.current += 1;
      cancelAnimation(progress);
      progress.set(0);
      direction.set(towardsEnd ? 1 : -1);
      entering.set(toRoute);
      leaving.set(fromRoute);
      setLeavingRoute(fromRoute);
      pending.current = transition.current;
    },
    [direction, entering, leaving, progress],
  );

  const start = useCallback(() => {
    const id = pending.current;
    if (id === null) return;
    pending.current = null;
    // Stall-proof: a busy UI thread pauses the slide instead of skipping it.
    progress.set(
      withMotion(1, MOTION_DURATION.tab, (finished) => {
        "worklet";
        if (finished) runOnJS(finish)(id);
      }),
    );
  }, [finish, progress]);

  const values: TabPagerValues = useRef({
    progress,
    direction,
    distance,
    entering,
    leaving,
  }).current;

  return { values, leavingRoute, prepare, start };
}

/** One tab's page: slides in or out while its tab is switched. */
export function TabPagerPage({
  route,
  pager,
  children,
}: {
  route: string;
  pager: TabPagerValues;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const travel = pager.direction.get() * pager.distance.get();
    if (pager.leaving.get() === route) {
      return { transform: [{ translateX: -travel * pager.progress.get() }] };
    }
    if (pager.entering.get() === route) {
      return {
        transform: [{ translateX: travel * (1 - pager.progress.get()) }],
      };
    }
    return { transform: [{ translateX: 0 }] };
  });

  return <Animated.View style={[styles.page, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
});
