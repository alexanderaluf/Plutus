import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { BottomSheet } from "@/shared/ui/app-bottom-sheet";
import type { FilledIconName } from "@/shared/ui/filled-icon";
import { Text } from "@/shared/ui/app-text";

import { Keycap } from "./surfaces";

/** Sheet title row: optional key or record tile, title, caption, trailing. */
export function SheetHeader({
  icon,
  iconTone,
  danger = false,
  leading,
  eyebrow,
  title,
  description,
  trailing,
  titleAlign = "start",
}: {
  icon?: FilledIconName;
  iconTone?: string;
  /** Tints the icon for a destructive question. */
  danger?: boolean;
  leading?: ReactNode;
  eyebrow?: string;
  title: string;
  description?: string;
  trailing?: ReactNode;
  titleAlign?: "start" | "center";
}) {
  const theme = useAppThemeColors();
  return (
    <View className="flex-row items-center gap-3">
      {leading ??
        (icon ? (
          <Keycap
            icon={icon}
            size={42}
            tone={iconTone ?? (danger ? theme.danger : undefined)}
          />
        ) : null)}
      <View
        className={`min-w-0 flex-1 gap-0.5 ${titleAlign === "center" ? "items-center" : ""}`}
      >
        {eyebrow ? (
          <Text numberOfLines={1} tone="accent" variant="eyebrow">
            {eyebrow}
          </Text>
        ) : null}
        <BottomSheet.Title numberOfLines={2}>{title}</BottomSheet.Title>
        {description ? (
          <BottomSheet.Description numberOfLines={4}>
            {description}
          </BottomSheet.Description>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

/** A recessed group of rows inside a sheet. */
export function SheetGroup({
  children,
  tone = "default",
  style,
}: {
  children: ReactNode;
  tone?: "default" | "danger";
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        {
          borderRadius: 14,
          borderCurve: "continuous",
          borderWidth: 1,
          overflow: "hidden",
          backgroundColor:
            tone === "danger"
              ? colorWithAlpha(theme.danger, theme.isDark ? 0.13 : 0.06)
              : theme.surface,
          borderColor:
            tone === "danger"
              ? colorWithAlpha(theme.danger, theme.isDark ? 0.34 : 0.22)
              : theme.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
