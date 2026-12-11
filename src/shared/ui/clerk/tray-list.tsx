import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";

/**
 * A Clerk tray cut into the cells of a virtualized list: a header cell, then
 * row cells. Rings are borders rather than shadows, so neighbouring cells
 * join without a seam and long lists stay cheap to draw.
 *
 * Which edges a cell draws depends on its position, so every View is pinned
 * with `collapsable={false}` (docs/android-mount-crash-safety.md).
 */
function useTrayColors() {
  const theme = useAppThemeColors();
  return {
    shell: theme.shell,
    surface: theme.surface,
    ring: theme.isDark ? "rgba(255,255,255,0.095)" : "rgba(19,19,22,0.085)",
    line: theme.isDark ? "rgba(255,255,255,0.075)" : "rgba(19,19,22,0.075)",
  };
}

export function TrayHeaderCell({
  title,
  trailing,
  children,
  isFirst = false,
  opensPanel = false,
}: {
  title?: string;
  trailing?: ReactNode;
  /** Custom header content instead of `title`. */
  children?: ReactNode;
  isFirst?: boolean;
  /** Draws the panel's top edge, when the rows below cannot know their place. */
  opensPanel?: boolean;
}) {
  const colors = useTrayColors();
  return (
    <View
      collapsable={false}
      style={[
        styles.top,
        {
          backgroundColor: colors.shell,
          borderColor: colors.ring,
          marginTop: isFirst ? 0 : 14,
        },
      ]}
    >
      {children ?? (
        <View style={styles.header}>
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
      )}
      {opensPanel ? (
        <View style={styles.panelWell}>
          <View
            style={[
              styles.panelTop,
              styles.cap,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
}

export function TrayRowCell({
  first = false,
  last = false,
  capped = false,
  children,
}: {
  /** First row of the panel. */
  first?: boolean;
  /** Last row of the panel; also closes the tray. */
  last?: boolean;
  /** No header cell above: the first row opens the tray itself. */
  capped?: boolean;
  children: ReactNode;
}) {
  const colors = useTrayColors();
  return (
    <View
      collapsable={false}
      style={[
        styles.side,
        { backgroundColor: colors.shell, borderColor: colors.ring },
        capped && first ? styles.sideTop : undefined,
        last ? styles.sideBottom : undefined,
      ]}
    >
      <View
        collapsable={false}
        style={[
          styles.panel,
          { backgroundColor: colors.surface, borderColor: colors.line },
          first ? styles.panelTop : undefined,
          last ? styles.panelBottom : undefined,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    borderCurve: "continuous",
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    minHeight: 36,
    paddingHorizontal: 14,
  },
  panelWell: { paddingHorizontal: 4 },
  cap: { borderLeftWidth: 1, borderRightWidth: 1, height: 13 },
  side: { borderLeftWidth: 1, borderRightWidth: 1, paddingHorizontal: 4 },
  sideTop: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    paddingTop: 4,
  },
  sideBottom: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomWidth: 1,
    paddingBottom: 4,
  },
  panel: { borderLeftWidth: 1, borderRightWidth: 1, overflow: "hidden" },
  panelTop: {
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    borderTopWidth: 1,
  },
  panelBottom: {
    borderBottomLeftRadius: 13,
    borderBottomRightRadius: 13,
    borderBottomWidth: 1,
  },
});
