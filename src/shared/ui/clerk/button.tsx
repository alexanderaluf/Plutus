import { LinearGradient } from "expo-linear-gradient";
import { Button as HeroButton, Spinner } from "heroui-native";
import type { ComponentProps, ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import {
  bevel,
  useAppThemeColors,
  type AppThemeColors,
} from "@/shared/theme/app-theme";
import { CHARCOAL_BEVEL, DANGER_BEVEL } from "@/shared/theme/clerk-palette";
import { elevation, type Elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

type Fill = {
  stops: readonly [string, string];
  gloss: boolean;
  elevation: Elevation;
};

function solidFill(
  kind: "primary" | "secondary" | "danger",
  theme: AppThemeColors,
): Fill {
  if (kind === "danger")
    return { stops: DANGER_BEVEL, gloss: true, elevation: "button" };
  if (kind === "secondary")
    return {
      stops: theme.isDark ? ["#464752", "#32333c"] : ["#ffffff", "#f4f4f6"],
      gloss: theme.isDark,
      elevation: "secondary",
    };
  return {
    stops: theme.isDark ? bevel(theme.primary) : CHARCOAL_BEVEL,
    gloss: true,
    // Clerk's violet glow fits only violet; other accents get a neutral ring.
    elevation: theme.isDark ? "dockAction" : "primary",
  };
}

/** Bevel and shadow of the main action, for buttons drawn in place. */
export function primaryFill(theme: AppThemeColors) {
  const fill = solidFill("primary", theme);
  return {
    stops: fill.stops,
    style: [
      { backgroundColor: fill.stops[1] },
      elevation(fill.elevation, theme.isDark),
    ] as StyleProp<ViewStyle>,
  };
}

/** Clerk's bevel: a vertical gradient with a soft 46%/54% gloss split. */
export function BevelFill({
  stops,
  gloss = true,
}: {
  stops: readonly [string, string];
  gloss?: boolean;
}) {
  return (
    <>
      <LinearGradient
        colors={[stops[0], stops[1]]}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      {gloss ? (
        <LinearGradient
          colors={[
            "rgba(255,255,255,0.16)",
            "rgba(255,255,255,0.04)",
            "rgba(255,255,255,0)",
          ]}
          locations={[0, 0.46, 0.54]}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </>
  );
}

type HeroButtonProps = ComponentProps<typeof HeroButton>;

/**
 * HeroUI's Button drawn as a Clerk button, with the same API.
 *
 * primary is the beveled charcoal/accent action, secondary/tertiary/outline
 * are the ceramic key, danger is beveled red, danger-soft is tinted. An
 * icon-only ghost button (every page's back and header actions) is a keycap.
 */
function ClerkButtonRoot({
  variant = "primary",
  isIconOnly,
  size,
  style,
  background,
  ...props
}: HeroButtonProps) {
  const theme = useAppThemeColors();
  const keycap = isIconOnly && variant === "ghost";
  const fill: Fill | null = keycap
    ? null
    : variant === "primary"
      ? solidFill("primary", theme)
      : variant === "danger"
        ? solidFill("danger", theme)
        : variant === "ghost" || variant === "danger-soft"
          ? null
          : solidFill("secondary", theme);

  return (
    <HeroButton
      {...props}
      feedbackVariant="scale"
      isIconOnly={isIconOnly}
      size={size ?? (keycap ? "sm" : undefined)}
      variant={fill && variant !== "primary" && variant !== "danger" ? "secondary" : variant}
      background={
        background ??
        (fill ? (
          <HeroButton.Background>
            <BevelFill stops={fill.stops} gloss={fill.gloss} />
          </HeroButton.Background>
        ) : undefined)
      }
      style={[
        fill ? elevation(fill.elevation, theme.isDark) : undefined,
        fill ? { backgroundColor: fill.stops[1], borderWidth: 0 } : undefined,
        keycap
          ? [
              styles.keycap,
              { backgroundColor: theme.surface },
              elevation("secondary", theme.isDark),
            ]
          : undefined,
        style as StyleProp<ViewStyle>,
      ]}
    />
  );
}

export const Button = Object.assign(ClerkButtonRoot, {
  Label: HeroButton.Label,
  Background: HeroButton.Background,
});

const HEIGHT = { sm: 36, md: 44, lg: 50 } as const;

/**
 * A labelled Clerk action. Haptics stay out: they play only after a write
 * resolves (src/shared/lib/haptics.ts).
 */
export function ActionButton({
  label,
  onPress,
  variant = "primary",
  size = "lg",
  icon,
  busy = false,
  disabled = false,
  accessibilityLabel,
  trailing,
  style,
}: {
  label?: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "danger-soft";
  size?: keyof typeof HEIGHT;
  icon?: FilledIconName;
  /** Shows a spinner and blocks presses. */
  busy?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppThemeColors();
  const soft = variant === "danger-soft";
  const fill = soft ? null : solidFill(variant, theme);
  const ink = soft
    ? theme.danger
    : variant === "secondary"
      ? theme.foreground
      : "#ffffff";
  const radius = size === "sm" ? 8 : 10;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: HEIGHT[size],
          borderRadius: radius,
          backgroundColor: fill ? fill.stops[1] : `${theme.danger}1f`,
          opacity: disabled ? 0.45 : pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        fill ? elevation(fill.elevation, theme.isDark) : undefined,
        style,
      ]}
    >
      <View
        style={[
          styles.actionInner,
          { borderRadius: radius, paddingHorizontal: size === "sm" ? 12 : 16 },
        ]}
      >
        {fill ? <BevelFill stops={fill.stops} gloss={fill.gloss} /> : null}
        {busy ? (
          <Spinner color={ink} size="sm" />
        ) : icon ? (
          <FilledIcon
            color={ink}
            name={icon}
            size={size === "sm" ? 15 : 18}
            weight={600}
          />
        ) : null}
        {label ? (
          <Text
            numberOfLines={1}
            variant="button"
            style={{
              color: ink,
              flexShrink: 1,
              ...(size === "lg" ? { fontSize: 15.5, lineHeight: 20 } : null),
              ...(size === "sm" ? { fontSize: 13, lineHeight: 17 } : null),
            }}
          >
            {label}
          </Text>
        ) : null}
        {trailing}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  keycap: { width: 40, height: 40, borderRadius: 10 },
  actionInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
  },
});
