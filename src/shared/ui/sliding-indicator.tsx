import { useCallback, useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
} from "react-native-reanimated";

import { MOTION_DURATION } from "@/shared/motion/motion-tokens";
import { withMotion } from "@/shared/motion/with-motion";

export type IndicatorFrame = { x: number; width: number };

/** The pill moves in step with the tab pages (same curve and duration). */
const MOVE_DURATION = MOTION_DURATION.tab;
/** With `stretch`, the trailing edge starts this much later than the leading one. */
const STRETCH_LAG = Math.round(MOVE_DURATION * 0.18);

/**
 * The next frame map after an item reports its layout. A hidden or detached
 * screen can report an empty layout; keeping the last real frame means the pill
 * is still in place when the page returns. Unchanged layouts keep the object.
 */
export function mergeIndicatorFrame<Key extends string>(
  current: Partial<Record<Key, IndicatorFrame>>,
  key: Key,
  { x, width }: IndicatorFrame,
): Partial<Record<Key, IndicatorFrame>> {
  if (!(width > 0) || !Number.isFinite(x)) return current;
  const previous = current[key];
  if (previous?.x === x && previous.width === width) return current;
  return { ...current, [key]: { x, width } };
}

/** Keeps the last real layout of each item, keyed by the item's value. */
export function useIndicatorFrames<Key extends string>() {
  const [frames, setFrames] = useState<Partial<Record<Key, IndicatorFrame>>>(
    {},
  );
  const onItemLayout = useCallback((key: Key, event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setFrames((current) => mergeIndicatorFrame(current, key, { x, width }));
  }, []);
  return { frames, onItemLayout };
}

/**
 * The selected-item pill for segmented controls and the tab bar.
 *
 * - It moves with transforms only (translate, plus a horizontal scale while it
 *   stretches), never `left`/`width`: layout props would re-run layout and
 *   commit a new tree on every frame, which stutters on weak phones. Items
 *   share one width (they are `flex: 1`), so the pill rests at scale 1.
 * - The committed React style holds the target frame. The animated style only
 *   drives the slide between frames, so if native animated props are dropped
 *   (a detached screen re-attaching) the pill still rests on the selection.
 * - Frames come from `onLayout`, which is measured from the physical left
 *   edge. The overlay is forced to LTR so `left` means the physical left edge
 *   in LTR, native RTL (where left/right are swapped) and style-only RTL alike.
 * - The first placement snaps; later changes slide with the app's motion
 *   curve on a stall-proof clock (`withMotion`). With `stretch` (the tab bar),
 *   the leading edge sets off first and the trailing edge catches up, so the
 *   pill stretches on its way and settles to its size on arrival.
 *
 * Render it inside the same parent whose children reported the frames.
 */
export function SlidingIndicator({
  frame,
  style,
  stretch = false,
}: {
  frame: IndicatorFrame | undefined;
  style?: StyleProp<ViewStyle>;
  stretch?: boolean;
}) {
  // The pill's physical left and right edges, animated separately.
  const start = useSharedValue(frame?.x ?? 0);
  const end = useSharedValue((frame?.x ?? 0) + (frame?.width ?? 0));
  // The committed width the transforms are relative to.
  const base = useSharedValue(frame?.width ?? 0);
  const placed = useRef(frame !== undefined);
  const lastX = useRef(frame?.x ?? 0);
  const x = frame?.x;
  const size = frame?.width;

  useEffect(() => {
    if (x === undefined || size === undefined) return;
    const towardsRight = x > lastX.current;
    lastX.current = x;
    base.set(size);
    if (!placed.current) {
      placed.current = true;
      start.set(x);
      end.set(x + size);
      return;
    }
    const trail = (target: number) =>
      stretch
        ? withDelay(STRETCH_LAG, withMotion(target, MOVE_DURATION - STRETCH_LAG))
        : withMotion(target, MOVE_DURATION);
    if (towardsRight) {
      end.set(withMotion(x + size, MOVE_DURATION));
      start.set(trail(x));
    } else {
      start.set(withMotion(x, MOVE_DURATION));
      end.set(trail(x + size));
    }
  }, [x, size, start, end, base, stretch]);

  const animatedStyle = useAnimatedStyle(() => {
    const width = base.get();
    const visible = Math.max(0, end.get() - start.get());
    if (!(width > 0)) return { transform: [{ translateX: start.get() }] };
    return {
      transform: [
        // Scaling is about the centre, so shift by half the size change.
        { translateX: start.get() + (visible - width) / 2 },
        { scaleX: visible / width },
      ],
    };
  });

  if (!frame) return null;
  return (
    <View pointerEvents="none" style={styles.overlay}>
      <Animated.View
        style={[
          style,
          styles.pill,
          // Resting place, committed with the selection itself.
          { width: frame.width, transform: [{ translateX: frame.x }] },
          animatedStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    direction: "ltr",
  },
  pill: { position: "absolute", top: 0, bottom: 0, left: 0 },
});
