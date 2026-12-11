import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type Animated as NativeAnimated,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconKey } from "@/shared/ui/clerk/controls";

// Mirrors the bottom navigation dock: 16pt edge inset, 62pt action button.
const DOCK_EDGE = 16;
const ACTION_SIZE = 62;
const SIZE = 46;
const GAP = 12;

type ScrollTopButtonProps = {
  scrollY: NativeAnimated.Value;
  /** True once at least one extra page has loaded, i.e. the user went deep. */
  armed: boolean;
  onPress: () => void;
};

/**
 * Floats centered above the tab bar's action button. It reacts to scrolling
 * through a threshold listener, so React renders only when it shows or hides.
 */
export function ScrollTopButton({
  scrollY,
  armed,
  onPress,
}: ScrollTopButtonProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    // One viewport down hides it again near the top after a manual scroll up.
    const threshold = height;
    let previous: boolean | undefined;
    const listener = scrollY.addListener(({ value }) => {
      const next = value > threshold;
      if (next === previous) return;
      previous = next;
      setScrolledDown(next);
    });
    return () => scrollY.removeListener(listener);
  }, [height, scrollY]);

  if (!armed || !scrolledDown) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(180)
        .easing(Easing.out(Easing.quad))
        .reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)}
      style={[
        styles.dock,
        {
          // `end` follows the layout direction, like the navigation dock row.
          end: DOCK_EDGE + (ACTION_SIZE - SIZE) / 2,
          bottom: Math.max(insets.bottom, 10) + ACTION_SIZE + GAP,
        },
      ]}
    >
      <IconKey
        accessibilityLabel={t("search.results.scrollTop")}
        icon="chevron-up"
        iconSize={22}
        onPress={onPress}
        size={SIZE}
        style={styles.button}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: { position: "absolute", zIndex: 25 },
  button: { borderRadius: 14 },
});
