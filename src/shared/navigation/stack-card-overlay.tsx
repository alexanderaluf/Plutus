import { Animated, StyleSheet, type ViewStyle } from "react-native";

import { useAppThemeColors } from "@/shared/theme/app-theme";

/** How far the outline reaches past the page's edge, before scaling. */
export const CARD_RING_WIDTH = 1.5;

/**
 * What `stack-transitions.ts` hands the overlay as its "style": the dim of the
 * page underneath, and an outline that follows the closing page.
 */
export type StackCardOverlayValues = {
  dim: Animated.WithAnimatedValue<number>;
  ring?: {
    opacity: Animated.WithAnimatedValue<number>;
    radius: Animated.WithAnimatedValue<number>;
    transform: Animated.WithAnimatedValue<ViewStyle>["transform"];
  };
};

/**
 * Drawn between the previous page and the page on top. It dims the previous
 * page, and while the top page goes back it draws a hairline ring around it:
 * a slightly larger rounded plate under the page, so only its rim shows. The
 * page itself never gets a border, so no layout changes and nothing is
 * redrawn; every value here runs on the native driver.
 */
export function StackCardOverlay({ style }: { style: unknown }) {
  const theme = useAppThemeColors();
  const { dim, ring } = style as StackCardOverlayValues;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.dim, { opacity: dim }]}
      />
      {ring ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              backgroundColor: theme.isDark
                ? "rgba(255,255,255,0.16)"
                : "rgba(19,19,22,0.14)",
              borderRadius: ring.radius,
              opacity: ring.opacity,
              transform: ring.transform,
            },
          ]}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: "#000" },
  ring: {
    position: "absolute",
    top: -CARD_RING_WIDTH,
    right: -CARD_RING_WIDTH,
    bottom: -CARD_RING_WIDTH,
    left: -CARD_RING_WIDTH,
  },
});

/** The stack's `cardOverlay` option. */
export function renderStackCardOverlay({ style }: { style: unknown }) {
  return <StackCardOverlay style={style} />;
}
