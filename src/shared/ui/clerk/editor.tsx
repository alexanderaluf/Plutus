import type { ReactNode } from "react";
import { Keyboard, Pressable, View } from "react-native";

import { colorWithAlpha, type AppThemeColors, useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { RecordIcon } from "@/shared/ui/record-icon";

import { RecordTile } from "./surfaces";

/**
 * Colours of a one-tap choice pill. Unchosen pills are quiet outlines; the
 * chosen one is tinted and ringed in its own colour (or the accent).
 */
export function choicePillStyle(
  theme: AppThemeColors,
  selected: boolean,
  color?: string,
) {
  const tint = color ?? theme.accentSolid;
  return {
    backgroundColor: selected
      ? colorWithAlpha(tint, theme.isDark ? 0.24 : 0.12)
      : theme.isDark
        ? "rgba(255,255,255,0.03)"
        : theme.surface,
    borderColor: selected ? tint : theme.border,
    borderWidth: 1,
  } as const;
}

/** The record's icon as it will look; a tap opens the icon picker. */
export function IconTileButton({
  accessibilityLabel,
  color,
  icon,
  iconPath,
  onPress,
  size = 58,
}: {
  accessibilityLabel: string;
  color: string;
  icon: string;
  iconPath?: string | null;
  onPress: () => void;
  size?: number;
}) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      <RecordTile color={color} size={size}>
        <RecordIcon
          color={color}
          name={icon}
          pathData={iconPath}
          size={Math.round(size * 0.46)}
        />
      </RecordTile>
      <View
        className="absolute -bottom-1.5 size-6 items-center justify-center"
        style={[
          {
            end: -6,
            borderRadius: 7,
            backgroundColor: theme.isDark ? "#2f3038" : "#ffffff",
          },
          elevation("secondary", theme.isDark),
        ]}
      >
        <FilledIcon name="pencil" size={12} />
      </View>
    </Pressable>
  );
}

/** An editor's main card: a Clerk tray with the key figure inside. */
export function EditorHero({
  children,
  busy = false,
}: {
  children: ReactNode;
  busy?: boolean;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      // Toggling pointerEvents flips whether Fabric can flatten this view
      // (docs/android-mount-crash-safety.md).
      collapsable={false}
      pointerEvents={busy ? "none" : "auto"}
      style={[
        {
          borderRadius: 18,
          borderCurve: "continuous",
          padding: 5,
          backgroundColor: theme.shell,
        },
        elevation("shell", theme.isDark),
      ]}
    >
      <View
        style={[
          {
            borderRadius: 13,
            borderCurve: "continuous",
            gap: 14,
            overflow: "hidden",
            padding: 14,
            backgroundColor: theme.surface,
          },
          elevation("raised", theme.isDark),
        ]}
      >
        {children}
      </View>
    </View>
  );
}
