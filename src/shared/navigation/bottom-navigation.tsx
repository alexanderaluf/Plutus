import { BottomSafeAreaGradient } from "@/shared/ui/safe-area-gradients";
import { LinearGradient } from "expo-linear-gradient";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptics } from "@/shared/lib/haptics";
import { Text } from "@/shared/ui/app-text";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import { bevel, useAppThemeColors } from "@/shared/theme/app-theme";
import { CHARCOAL_BEVEL } from "@/shared/theme/clerk-palette";
import { elevation } from "@/shared/theme/elevation";
import { BevelFill } from "@/shared/ui/clerk/button";
import {
  SlidingIndicator,
  useIndicatorFrames,
} from "@/shared/ui/sliding-indicator";

import { navigationItems } from "./navigation-config";
import type { TabId } from "./types";

type BottomNavigationProps = {
  activeItem: TabId;
  onChange: (item: TabId) => void;
  onActionPress: (item: TabId) => void;
};

const actionIcons = {
  home: "plus-thick",
  accounts: "credit-card-plus",
  reports: "query-stats",
  search: "magnify",
} satisfies Record<TabId, FilledIconName>;

export function BottomNavigation({
  activeItem,
  onChange,
  onActionPress,
}: BottomNavigationProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const colors = useAppThemeColors();
  const { frames: tabFrames, onItemLayout } = useIndicatorFrames<TabId>();
  const actionOpacity = useSharedValue(1);
  const actionTranslateY = useSharedValue(0);
  const [displayedActionItem, setDisplayedActionItem] =
    useState<TabId>(activeItem);
  const targetActionItem = useRef(activeItem);
  const actionIcon = actionIcons[displayedActionItem];
  const actionStops = colors.isDark ? bevel(colors.primary) : CHARCOAL_BEVEL;
  const tabLabels: Record<TabId, string> = {
    home: t("navigation.tabs.home"),
    accounts: t("navigation.tabs.accounts"),
    reports: t("navigation.tabs.reports"),
    search: t("navigation.tabs.search"),
  };
  const actionLabels: Record<TabId, string> = {
    home: t("navigation.actions.addTransaction"),
    accounts: t("navigation.actions.addAccount"),
    reports: t("navigation.actions.reviewPeriod"),
    search: t("navigation.actions.openSearch"),
  };

  const showNextActionIcon = useCallback(() => {
    setDisplayedActionItem(targetActionItem.current);
    actionTranslateY.set(-12);

    requestAnimationFrame(() => {
      actionTranslateY.set(
        withTiming(0, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        }),
      );
      actionOpacity.set(
        withTiming(1, {
          duration: 190,
          easing: Easing.out(Easing.quad),
        }),
      );
    });
  }, [actionOpacity, actionTranslateY]);

  useEffect(() => {
    if (activeItem === displayedActionItem) return;

    targetActionItem.current = activeItem;
    actionTranslateY.set(
      withTiming(12, {
        duration: 150,
        easing: Easing.in(Easing.cubic),
      }),
    );
    actionOpacity.set(
      withTiming(
        0,
        { duration: 120, easing: Easing.in(Easing.quad) },
        (finished) => {
          if (finished) runOnJS(showNextActionIcon)();
        },
      ),
    );
  }, [
    activeItem,
    actionOpacity,
    actionTranslateY,
    displayedActionItem,
    showNextActionIcon,
  ]);

  const actionIconStyle = useAnimatedStyle(() => ({
    opacity: actionOpacity.get(),
    transform: [{ translateY: actionTranslateY.get() }],
  }));

  return (
    <>
      <BottomSafeAreaGradient fadeHeight={128} />

      <View
        pointerEvents="box-none"
        style={[styles.dock, { bottom: Math.max(insets.bottom, 10) }]}
      >
        <View
          style={[
            styles.navigationPill,
            { backgroundColor: colors.isDark ? "#1c1c22" : "#ffffff" },
            elevation("popover", colors.isDark),
          ]}
        >
          {colors.isDark ? (
            <LinearGradient
              colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0)"]}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />
          ) : null}

          <View accessibilityRole="tablist" style={styles.tabsTrack}>
            <SlidingIndicator
              frame={tabFrames[activeItem]}
              style={[
                styles.activeIndicator,
                {
                  backgroundColor: colors.isDark ? "#2a2a34" : "#f2f2f5",
                  borderColor: colors.isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(19,19,22,0.06)",
                },
              ]}
            />

            {navigationItems.map((item) => {
              const isActive = item.id === activeItem;

              return (
                <Pressable
                  key={item.id}
                  accessibilityLabel={tabLabels[item.id]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  hitSlop={4}
                  onLayout={(event) => onItemLayout(item.id, event)}
                  onPress={() => onChange(item.id)}
                  style={({ pressed }) => [
                    styles.tab,
                    pressed && styles.pressed,
                  ]}
                >
                  <FilledIcon
                    color={isActive ? colors.foreground : colors.muted}
                    name={item.icon}
                    size={20}
                    weight={isActive ? 600 : 400}
                  />
                  <Text
                    allowFontScaling={false}
                    className={isActive ? "font-semibold" : "font-medium"}
                    numberOfLines={1}
                    style={[
                      styles.label,
                      { color: isActive ? colors.foreground : colors.muted },
                    ]}
                  >
                    {tabLabels[item.id]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          accessibilityLabel={actionLabels[activeItem]}
          accessibilityRole="button"
          onPress={() => {
            haptics.action();
            onActionPress(activeItem);
          }}
          style={({ pressed }) => [
            styles.actionButton,
            {
              backgroundColor: actionStops[1],
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
            elevation("dockAction", colors.isDark),
          ]}
        >
          <View pointerEvents="none" style={styles.actionFill}>
            <BevelFill stops={actionStops} />
          </View>
          <Animated.View style={[styles.actionIcon, actionIconStyle]}>
            <FilledIcon
              color="#ffffff"
              name={actionIcon}
              size={23}
              weight={600}
            />
          </Animated.View>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  dock: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    left: 0,
    paddingHorizontal: 16,
    position: "absolute",
    right: 0,
    zIndex: 20,
  },
  navigationPill: {
    alignItems: "stretch",
    borderCurve: "continuous",
    borderRadius: 20,
    flex: 1,
    flexDirection: "row",
    height: 62,
    overflow: "hidden",
  },
  tabsTrack: {
    flex: 1,
    flexDirection: "row",
    margin: 5,
  },
  tab: {
    alignItems: "center",
    borderRadius: 15,
    flex: 1,
    gap: 3,
    justifyContent: "center",
    minWidth: 0,
  },
  activeIndicator: {
    borderCurve: "continuous",
    borderRadius: 15,
    borderWidth: 1,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
    textAlign: "center",
    width: "100%",
  },
  actionButton: {
    alignItems: "center",
    borderCurve: "continuous",
    borderRadius: 20,
    height: 62,
    justifyContent: "center",
    width: 62,
  },
  actionFill: {
    ...StyleSheet.absoluteFill,
    borderCurve: "continuous",
    borderRadius: 20,
    overflow: "hidden",
  },
  actionIcon: {
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.72 },
});
