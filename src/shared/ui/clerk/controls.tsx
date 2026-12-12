import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode, Ref } from "react";
import {
  Pressable,
  View,
  type StyleProp,
  type ViewInstance,
  type ViewStyle,
} from "react-native";

import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import { useAppLocalization } from "@/localization/localization-provider";

import { ActionButton } from "./button";
import { Hatch } from "./backgrounds";
import { Keycap } from "./surfaces";

export type StatusTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger";

/** A tinted status pill with a hairline ring and an optional dot. */
export function StatusBadge({
  label,
  tone = "neutral",
  color,
  dot = true,
}: {
  label: string;
  tone?: StatusTone;
  /** Overrides the tone, e.g. with a record's own colour. */
  color?: string;
  dot?: boolean;
}) {
  const theme = useAppThemeColors();
  const ink =
    color ?? (tone === "neutral" ? theme.foregroundSecondary : theme[tone]);
  const neutral = tone === "neutral" && !color;
  return (
    <View
      className="shrink-0 flex-row items-center gap-1.5 self-start rounded-full px-2.5"
      style={{
        paddingVertical: 3,
        backgroundColor: neutral
          ? theme.isDark
            ? "#26262e"
            : "#f3f3f6"
          : colorWithAlpha(ink, theme.isDark ? 0.15 : 0.09),
        borderColor: neutral ? theme.border : colorWithAlpha(ink, 0.26),
        borderWidth: 1,
      }}
    >
      {dot ? (
        <View
          style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: ink }}
        />
      ) : null}
      <Text
        numberOfLines={1}
        variant="chip"
        style={{
          color: ink,
          fontSize: 11.5,
          lineHeight: 15,
          fontVariant: ["tabular-nums"],
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/** A selectable pill: raised with an accent dot when selected. */
export function Chip({
  label,
  selected = false,
  dashed = false,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityRole = "button",
  compact = false,
}: {
  label: string;
  selected?: boolean;
  /** For "add" slots. */
  dashed?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "radio" | "tab";
  compact?: boolean;
}) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected, checked: selected }}
      hitSlop={compact ? 6 : 4}
      onPress={onPress}
      className={`flex-row items-center justify-center gap-1.5 rounded-full pe-3.5 ${leading ? "ps-1.5" : "ps-3.5"}`}
      style={({ pressed }) => [
        {
          minHeight: compact ? 32 : 38,
          borderWidth: 1,
          opacity: pressed ? 0.8 : 1,
          borderStyle: dashed ? "dashed" : "solid",
          borderColor: selected ? "transparent" : theme.border,
          backgroundColor: selected
            ? theme.isDark
              ? "#2a2a33"
              : "#ffffff"
            : theme.isDark
              ? "rgba(255,255,255,0.03)"
              : "rgba(255,255,255,0.65)",
        },
        selected ? elevation("thumb", theme.isDark) : undefined,
      ]}
    >
      {leading ?? (selected ? <AccentDot /> : null)}
      <Text
        numberOfLines={1}
        variant="chip"
        style={{
          color: selected ? theme.foreground : theme.foregroundSecondary,
          fontSize: 13,
          maxWidth: 190,
        }}
      >
        {label}
      </Text>
      {trailing}
    </Pressable>
  );
}

export function AccentDot({ size = 6 }: { size?: number }) {
  const theme = useAppThemeColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: theme.accentSolid,
      }}
    />
  );
}

/** Progress or share; `value` runs 0–1. */
export function MetricBar({
  value,
  color,
  height = 8,
}: {
  value: number;
  color?: string;
  height?: number;
}) {
  const theme = useAppThemeColors();
  const { isRTL } = useAppLocalization();
  const tint = color ?? theme.accentSolid;
  const ratio = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), 1);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      className="w-full overflow-hidden rounded-full"
      style={{
        height,
        backgroundColor: theme.isDark ? "#141418" : "#eeeef2",
        borderColor: theme.border,
        borderWidth: 1,
      }}
    >
      {ratio > 0 ? (
        <LinearGradient
          colors={[tint, colorWithAlpha(tint, 0.72)]}
          end={{ x: isRTL ? 0 : 1, y: 0.5 }}
          start={{ x: isRTL ? 1 : 0, y: 0.5 }}
          style={{
            width: `${Math.max(ratio * 100, 3)}%`,
            height: "100%",
            borderRadius: 999,
          }}
        />
      ) : null}
    </View>
  );
}

/** Two shares of one total, e.g. income against spending. */
export function SplitBar({
  primary,
  secondary,
}: {
  primary: number;
  secondary: number;
}) {
  const theme = useAppThemeColors();
  const a = Math.max(0, primary);
  const b = Math.max(0, secondary);
  const total = a + b;
  if (total <= 0) return null;
  return (
    <View
      accessible={false}
      className="h-2 w-full flex-row gap-1 overflow-hidden rounded-full"
      style={{ backgroundColor: theme.isDark ? "#141418" : "#eeeef2" }}
    >
      {a > 0 ? (
        <View
          className="h-full rounded-full"
          style={{
            backgroundColor: theme.successSolid,
            flex: Math.max(a / total, 0.04),
          }}
        />
      ) : null}
      {b > 0 ? (
        <View
          className="h-full rounded-full"
          style={{
            backgroundColor: theme.dangerSolid,
            flex: Math.max(b / total, 0.04),
          }}
        />
      ) : null}
    </View>
  );
}

/** Clerk's dashed slot with a hatched key. */
export function ClerkEmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  tone = "muted",
}: {
  icon: FilledIconName;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "muted" | "danger";
}) {
  const theme = useAppThemeColors();
  return (
    <View
      accessibilityRole={tone === "danger" ? "alert" : undefined}
      className="items-center rounded-2xl px-6 py-8"
      style={{
        borderColor: theme.isDark ? "rgba(255,255,255,0.12)" : "#d4d4dc",
        borderWidth: 1,
        borderStyle: "dashed",
        backgroundColor: colorWithAlpha(
          theme.surface,
          theme.isDark ? 0.35 : 0.55,
        ),
      }}
    >
      <Keycap size={48}>
        <Hatch />
        <FilledIcon
          name={icon}
          size={21}
          tone={tone === "danger" ? "danger" : "muted"}
        />
      </Keycap>
      {title ? (
        <Text
          className="mt-4 text-center"
          style={{ textAlign: "center" }}
          tone={tone === "danger" ? "danger" : "foreground"}
          variant="cardTitle"
        >
          {title}
        </Text>
      ) : null}
      {description ? (
        <Text
          className={title ? "mt-1" : "mt-4"}
          style={{ textAlign: "center" }}
          tone="secondary"
          variant="caption"
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="mt-4">
          <ActionButton
            label={actionLabel}
            onPress={onAction}
            size="sm"
            variant="secondary"
          />
        </View>
      ) : null}
    </View>
  );
}

/** A small ceramic icon button, 40px. */
export function IconKey({
  icon,
  onPress,
  accessibilityLabel,
  selected,
  size = 40,
  iconSize = 19,
  disabled,
  style,
  children,
  ref,
}: {
  icon?: FilledIconName;
  onPress: () => void;
  accessibilityLabel: string;
  selected?: boolean;
  size?: number;
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Lets a page grow out of this key (see `navigateFromView`). */
  ref?: Ref<ViewInstance>;
}) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      ref={ref}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 10,
          backgroundColor: theme.isDark ? "#26262e" : "#ffffff",
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
        elevation("secondary", theme.isDark),
        style,
      ]}
    >
      {children ?? (icon ? <FilledIcon name={icon} size={iconSize} /> : null)}
    </Pressable>
  );
}

/** A card-table row: key, title, subtitle, value or trailing control. */
export function ListRow({
  icon,
  iconTone,
  leading,
  title,
  subtitle,
  value,
  trailing,
  danger = false,
  selected,
  onPress,
  disabled,
  accessibilityLabel,
  accessibilityRole,
}: {
  icon?: FilledIconName;
  iconTone?: string;
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  value?: string;
  trailing?: ReactNode;
  danger?: boolean;
  /** Set for radio rows; draws the Clerk check ring. */
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "radio" | "checkbox";
}) {
  const theme = useAppThemeColors();
  const radio = selected !== undefined;
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole ?? (radio ? "radio" : "button")}
      accessibilityState={radio ? { checked: selected, disabled } : { disabled }}
      disabled={disabled || !onPress}
      onPress={onPress}
      className="flex-row items-center gap-3 px-3.5 py-2.5"
      style={({ pressed }) => ({
        minHeight: 56,
        opacity: disabled ? 0.45 : 1,
        backgroundColor: selected
          ? colorWithAlpha(theme.accentSolid, theme.isDark ? 0.14 : 0.06)
          : pressed
            ? danger
              ? colorWithAlpha(theme.danger, 0.1)
              : theme.surfaceSecondary
            : "transparent",
      })}
    >
      {leading ??
        (icon ? (
          <Keycap icon={icon} size={34} tone={danger ? theme.danger : iconTone} />
        ) : null)}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          numberOfLines={1}
          tone={danger ? "danger" : "foreground"}
          variant="bodyMedium"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} tone="secondary" variant="caption">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text
          className="max-w-[46%]"
          numberOfLines={1}
          tone="secondary"
          variant="captionMedium"
        >
          {value}
        </Text>
      ) : null}
      {trailing ??
        (radio ? (
          <CheckRing checked={selected} />
        ) : onPress && !danger ? (
          <FilledIcon name="chevron-right" size={16} tone="muted" />
        ) : null)}
    </Pressable>
  );
}

export function CheckRing({ checked }: { checked: boolean }) {
  const theme = useAppThemeColors();
  return (
    <View
      className="size-5 shrink-0 items-center justify-center rounded-full"
      style={{
        borderWidth: 1.5,
        borderColor: checked ? theme.accentSolid : theme.fieldBorder,
        backgroundColor: checked ? theme.accentSolid : "transparent",
      }}
    >
      {checked ? (
        <FilledIcon color="#ffffff" name="check" size={12} weight={600} />
      ) : null}
    </View>
  );
}
