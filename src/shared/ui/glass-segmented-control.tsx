import type { RefObject } from "react";
import { Pressable, StyleSheet, View, type ViewInstance } from "react-native";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import {
  SlidingIndicator,
  useIndicatorFrames,
} from "@/shared/ui/sliding-indicator";

type SegmentValue = string | number;
type SegmentOption<Value extends SegmentValue> = {
  label: string;
  value: Value;
};

type GlassSegmentedControlProps<Value extends SegmentValue> = {
  accessibilityLabel?: string;
  /** Set when the control floats over scrolling content: it gets a shadow. */
  blurTarget?: RefObject<ViewInstance | null>;
  fitLabels?: boolean;
  minHeight?: number;
  multilineLabels?: boolean;
  onChange: (value: Value) => void;
  options: readonly SegmentOption<Value>[];
  tabPaddingHorizontal?: number;
  textSize?: number;
  value: Value;
};

/**
 * Clerk's segmented control: an opaque hairline track, a raised thumb, and
 * (up to three options) an accent dot against hollow rings.
 */
export function GlassSegmentedControl<Value extends SegmentValue>({
  accessibilityLabel,
  blurTarget,
  fitLabels = false,
  minHeight = 44,
  multilineLabels = false,
  onChange,
  options,
  tabPaddingHorizontal = 8,
  textSize = 13.5,
  value,
}: GlassSegmentedControlProps<Value>) {
  const colors = useAppThemeColors();
  const { frames, onItemLayout } = useIndicatorFrames<string>();
  const showDots = options.length <= 3;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tablist"
      style={[
        styles.container,
        {
          backgroundColor: colors.isDark ? "#17171c" : "#eeeef1",
          borderColor: colors.border,
        },
        blurTarget ? elevation("pinned", colors.isDark) : undefined,
      ]}
    >
      <View style={styles.track}>
        <SlidingIndicator
          frame={frames[String(value)]}
          style={[
            styles.indicator,
            { backgroundColor: colors.isDark ? "#2a2a33" : "#ffffff" },
            elevation("thumb", colors.isDark),
          ]}
        />
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              onLayout={(event) => onItemLayout(String(option.value), event)}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.tab,
                {
                  minHeight: Math.min(minHeight, 48) - 6,
                  paddingHorizontal: tabPaddingHorizontal,
                },
                pressed && styles.pressed,
              ]}
            >
              {showDots ? (
                <View
                  style={[
                    styles.dot,
                    isSelected
                      ? { backgroundColor: colors.accentSolid, borderWidth: 0 }
                      : { borderColor: colors.muted },
                  ]}
                />
              ) : null}
              <Text
                adjustsFontSizeToFit={fitLabels || multilineLabels}
                minimumFontScale={
                  fitLabels || multilineLabels ? 0.78 : undefined
                }
                numberOfLines={multilineLabels ? 2 : 1}
                className="shrink font-medium"
                style={{
                  color: isSelected
                    ? colors.foreground
                    : colors.foregroundSecondary,
                  fontSize: Math.min(textSize, 14),
                  lineHeight: multilineLabels
                    ? Math.min(textSize, 14) * 1.2
                    : undefined,
                  textAlign: "center",
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 12, borderCurve: "continuous", borderWidth: 1 },
  track: { flexDirection: "row", margin: 3, position: "relative" },
  indicator: { borderRadius: 9, borderCurve: "continuous" },
  tab: {
    alignItems: "center",
    borderRadius: 9,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minWidth: 0,
    zIndex: 1,
  },
  dot: { width: 6, height: 6, borderRadius: 3, borderWidth: 1.25 },
  pressed: { opacity: 0.72 },
});
