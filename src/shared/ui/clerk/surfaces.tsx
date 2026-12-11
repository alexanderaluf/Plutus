import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import {
  colorWithAlpha,
  recordInk,
  useAppThemeColors,
} from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

/** A Clerk bento card: white or top-lit ceramic, 16px radius. */
export function ClerkCard({
  children,
  className = "p-4",
  selected = false,
  style,
  ...props
}: ViewProps & { className?: string; selected?: boolean }) {
  const theme = useAppThemeColors();
  return (
    <View
      {...props}
      collapsable={false}
      style={[
        styles.card,
        { backgroundColor: theme.surface },
        elevation("card", theme.isDark),
        selected
          ? { borderColor: theme.accentSolid, borderWidth: 1.5 }
          : undefined,
        style,
      ]}
    >
      <View collapsable={false} className={className}>{children}</View>
    </View>
  );
}

/**
 * Clerk's double-shell tray: a recessed frame around a raised panel, with an
 * optional footer that sits in the tray. One per screen, for its main figure.
 */
export function ClerkShellCard({
  children,
  footer,
  background,
  prismatic = false,
  innerClassName = "p-4",
  style,
}: {
  children: ReactNode;
  footer?: ReactNode;
  /** Decoration drawn inside the raised panel, behind the content. */
  background?: ReactNode;
  prismatic?: boolean;
  innerClassName?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        styles.shell,
        { backgroundColor: theme.shell },
        elevation("shell", theme.isDark),
        style,
      ]}
    >
      {prismatic ? (
        <LinearGradient
          colors={[
            colorWithAlpha(theme.sky, theme.isDark ? 0.5 : 0.2),
            colorWithAlpha(theme.accentSolid, theme.isDark ? 0.4 : 0.28),
            colorWithAlpha(theme.accentSolid, 0),
          ]}
          end={{ x: 1, y: 0 }}
          pointerEvents="none"
          start={{ x: 0, y: 0 }}
          style={styles.prism}
        />
      ) : null}
      <View
        style={[
          styles.inner,
          { backgroundColor: theme.surface },
          elevation("raised", theme.isDark),
        ]}
      >
        <LinearGradient
          colors={
            theme.isDark
              ? ["rgba(255,255,255,0.055)", "rgba(255,255,255,0)"]
              : ["rgba(255,255,255,1)", "rgba(247,247,248,0.55)"]
          }
          locations={[0, 0.7]}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        {background}
        <View collapsable={false} className={`grow ${innerClassName}`}>{children}</View>
      </View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

/**
 * A titled tray around a table of rows: the mono label and an optional
 * trailing control sit in the frame, the rows on the raised panel.
 */
export function TrayCard({
  title,
  trailing,
  footer,
  children,
  style,
}: {
  title?: string;
  trailing?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        styles.shell,
        { backgroundColor: theme.shell },
        elevation("shell", theme.isDark),
        style,
      ]}
    >
      {title ? (
        <View style={styles.trayHeader}>
          <Text
            accessibilityRole="header"
            className="min-w-0 flex-1"
            numberOfLines={1}
            tone="secondary"
            variant="overline"
          >
            {title}
          </Text>
          {trailing}
        </View>
      ) : null}
      <View
        style={[
          styles.inner,
          { backgroundColor: theme.surface },
          elevation("raised", theme.isDark),
        ]}
      >
        {children}
      </View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

/** A tray whose frame carries a parent row, with its children on the panel. */
export function TrayFamily({
  header,
  children,
}: {
  header: ReactNode;
  children: ReactNode;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        styles.shell,
        { backgroundColor: theme.shell },
        elevation("shell", theme.isDark),
      ]}
    >
      <View style={styles.familyHeader}>{header}</View>
      <View
        style={[
          styles.inner,
          { backgroundColor: theme.surface },
          elevation("raised", theme.isDark),
        ]}
      >
        {children}
      </View>
    </View>
  );
}

/** A recessed tile for a figure inside a card. */
export function InsetTile({
  children,
  className = "gap-1 px-3 py-2.5",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      className={`min-w-0 flex-1 ${className}`}
      style={[
        styles.inset,
        {
          backgroundColor: theme.surfaceSecondary,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A beveled ceramic icon tile. `tone` tints it, e.g. for danger. */
export function Keycap({
  icon,
  tone,
  size = 36,
  iconSize,
  children,
}: {
  icon?: FilledIconName;
  tone?: string;
  size?: number;
  iconSize?: number;
  /** Custom glyph instead of `icon`. */
  children?: ReactNode;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        styles.keycap,
        {
          width: size,
          height: size,
          borderRadius: size >= 34 ? 10 : 8,
          backgroundColor: tone
            ? colorWithAlpha(tone, theme.isDark ? 0.16 : 0.09)
            : theme.isDark
              ? "#26262e"
              : "#ffffff",
          borderColor: tone
            ? colorWithAlpha(tone, theme.isDark ? 0.3 : 0.2)
            : theme.border,
        },
        tone ? undefined : elevation("secondary", theme.isDark),
      ]}
    >
      {children ??
        (icon ? (
          <FilledIcon
            color={tone ?? theme.foreground}
            name={icon}
            size={iconSize ?? Math.round(size * 0.48)}
          />
        ) : null)}
    </View>
  );
}

/** A record's own icon (account, category, budget) on its own colour. */
export function RecordTile({
  color,
  size = 40,
  dashed = false,
  children,
}: {
  color: string;
  size?: number;
  dashed?: boolean;
  children: ReactNode;
}) {
  const { isDark } = useAppThemeColors();
  // Tinted with the legible shade, so pale colours still draw a tile.
  const ink = recordInk(color, isDark);
  return (
    <View
      style={[
        styles.keycap,
        {
          width: size,
          height: size,
          borderRadius: size >= 34 ? 10 : 8,
          backgroundColor: isDark
            ? colorWithAlpha(color, 0.2)
            : colorWithAlpha(ink, 0.12),
          borderColor: colorWithAlpha(ink, dashed ? 0.7 : 0.34),
          borderStyle: dashed ? "dashed" : "solid",
        },
      ]}
    >
      {children}
    </View>
  );
}

/** Monospace inline badge: currency codes, masked numbers, counts. */
export function CodePill({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: string;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        styles.code,
        {
          backgroundColor: tone
            ? colorWithAlpha(tone, theme.isDark ? 0.16 : 0.08)
            : theme.isDark
              ? "#26262e"
              : "#f4f4f6",
          borderColor: tone ? colorWithAlpha(tone, 0.28) : theme.border,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        variant="code"
        style={{ color: tone ?? theme.foregroundSecondary }}
      >
        {children}
      </Text>
    </View>
  );
}

/** Mono overline above a group of cards or rows. */
export function SectionLabel({
  children,
  trailing,
}: {
  children: string;
  trailing?: ReactNode;
}) {
  return (
    <View className="flex-row items-center justify-between gap-3 px-1">
      <Text
        accessibilityRole="header"
        className="min-w-0 flex-1"
        numberOfLines={1}
        tone="secondary"
        variant="overline"
      >
        {children}
      </Text>
      {trailing}
    </View>
  );
}

/** Opening lines of a settings page or a section of it. */
export function PageIntro({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <View className="gap-0.5 px-1">
      <Text accessibilityRole="header" variant="heading">
        {title}
      </Text>
      {description ? (
        <Text tone="secondary" variant="caption">
          {description}
        </Text>
      ) : null}
    </View>
  );
}

export function Hairline({ inset = 0 }: { inset?: number }) {
  const theme = useAppThemeColors();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: theme.border,
        marginStart: inset,
      }}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderCurve: "continuous", overflow: "hidden" },
  shell: { borderRadius: 18, borderCurve: "continuous", padding: 5 },
  inner: {
    borderRadius: 13,
    borderCurve: "continuous",
    flexGrow: 1,
    overflow: "hidden",
  },
  footer: { paddingHorizontal: 11, paddingTop: 9, paddingBottom: 5 },
  familyHeader: { borderRadius: 13, overflow: "hidden" },
  trayHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    minHeight: 34,
    paddingBottom: 5,
    paddingEnd: 6,
    paddingStart: 11,
  },
  prism: {
    position: "absolute",
    top: 0,
    left: 18,
    right: 18,
    height: 1.5,
    borderRadius: 2,
  },
  inset: { borderRadius: 12, borderCurve: "continuous", borderWidth: 1 },
  keycap: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    flexShrink: 0,
    overflow: "hidden",
  },
  code: {
    borderRadius: 6,
    borderWidth: 1,
    flexShrink: 0,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
});
