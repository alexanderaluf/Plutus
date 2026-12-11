import { TopSafeAreaGradient } from "@/shared/ui/safe-area-gradients";
import type { PropsWithChildren } from "react";
import { useEffect, useMemo, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const COLLAPSING_HEADER_HEIGHT = 56;
const HEADER_FADE_DISTANCE = 40;
/** Space below a header for its shadow, inside the clipping box. */
const HEADER_SHADOW_ROOM = 20;

export function useCollapsingHeader() {
  const [scrollY] = useState(() => new Animated.Value(0));
  const [headerHidden, setHeaderHidden] = useState(false);

  useEffect(() => {
    let previousHidden: boolean | undefined;
    const listener = scrollY.addListener(({ value }) => {
      const hidden = value >= HEADER_FADE_DISTANCE;
      if (hidden === previousHidden) return;
      previousHidden = hidden;
      setHeaderHidden(hidden);
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY]);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
      }),
    [scrollY],
  );

  return { headerHidden, onScroll, scrollY };
}

export function CollapsingHeaderSpacer({
  height = COLLAPSING_HEADER_HEIGHT,
}: {
  height?: number;
}) {
  const insets = useSafeAreaInsets();
  return <View aria-hidden style={{ height: height + insets.top }} />;
}

export function CollapsingHeader({
  children,
  height = COLLAPSING_HEADER_HEIGHT,
  horizontalInset = 16,
  headerHidden,
  scrollY,
  topInset,
}: PropsWithChildren<{
  height?: number;
  horizontalInset?: number;
  headerHidden: boolean;
  scrollY: Animated.Value;
  topInset?: number;
}>) {
  const insets = useSafeAreaInsets();
  const translateY = scrollY.interpolate({
    inputRange: [0, COLLAPSING_HEADER_HEIGHT],
    outputRange: [0, -COLLAPSING_HEADER_HEIGHT],
    extrapolate: "clamp",
  });
  const opacity = scrollY.interpolate({
    inputRange: [0, HEADER_FADE_DISTANCE],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  return (
    <>
      <TopSafeAreaGradient headerHidden={headerHidden} />
      <View
        collapsable={false}
        pointerEvents={headerHidden ? "none" : "box-none"}
        accessibilityElementsHidden={headerHidden}
        importantForAccessibility={
          headerHidden ? "no-hide-descendants" : "auto"
        }
        style={[
          styles.clip,
          {
            height: height + HEADER_SHADOW_ROOM,
            paddingHorizontal: horizontalInset,
            top: topInset ?? insets.top,
          },
        ]}
      >
        <Animated.View style={{ opacity, transform: [{ translateY }] }}>
          {children}
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Only keeps the sliding header out of the status bar. It spans the screen,
  // because a box as narrow as the header slices its buttons' rings and shadows.
  clip: {
    left: 0,
    overflow: "hidden",
    position: "absolute",
    right: 0,
    zIndex: 20,
  },
});
