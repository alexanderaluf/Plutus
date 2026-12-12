import { AppAlert } from "@/shared/ui/app-alert";
import { usePathname, useRouter } from "expo-router";
import {
  TabList,
  Tabs,
  TabSlot,
  TabTrigger,
  useTabTrigger,
  type TabSlotProps,
} from "expo-router/ui";
import { useEffect, useState, type ReactNode } from "react";
import { Freeze } from "react-freeze";
import { useTranslation } from "react-i18next";
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { LayoutAnimationConfig } from "react-native-reanimated";
import { Screen } from "react-native-screens";

import { BottomNavigation } from "./bottom-navigation";
import {
  getTabFromPathname,
  navigationItems,
  tabIndex,
  tabRouteName,
} from "./navigation-config";
import { ProjectionPrewarm } from "./projection-prewarm";
import { TabActionProvider, useTabActionRegistry } from "./tab-actions";
import { TabEntryProvider, useTabEntryRegistry } from "./tab-entry";
import { TabPagerPage, useTabPager, type TabPagerValues } from "./tab-pager";
import type { TabId } from "./types";
import { useAppLocalization } from "@/localization/localization-provider";
import { MOTION_SHAPE } from "@/shared/motion/motion-tokens";
import { navigateFromView } from "@/shared/motion/transition-origin";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import {
  AmountPrivacyPage,
  AmountPrivacyProvider,
} from "@/shared/ui/amount-privacy";

type TabPagerRender = {
  pager: TabPagerValues;
  /** The tab sliding out, visible only while the pages slide. */
  leavingRoute: string | null;
  /** The tab shown at launch; only its first mount plays the entrance. */
  initialRoute: string;
};

/**
 * Visited tabs stay mounted, so switching back is instant: no remount, no
 * recomputed projections and scroll/filter state is preserved. Hidden tabs
 * are frozen, so a save re-renders only the visible tab; a frozen tab catches
 * up once, from shared per-document caches, when it is shown again.
 *
 * Switching tabs slides the pages past each other (see tab-pager.tsx): for the
 * length of the slide the old tab stays visible, attached and unfrozen as the
 * leaving tab, laid over the same area as the new one.
 */
function renderTabScreen(
  descriptor: Parameters<NonNullable<TabSlotProps["renderFn"]>>[0],
  {
    isFocused,
    loaded,
    detachInactiveScreens,
  }: Parameters<NonNullable<TabSlotProps["renderFn"]>>[1],
  { pager, leavingRoute, initialRoute }: TabPagerRender,
) {
  // Lazy: a tab is mounted on its first visit, then kept.
  if (!loaded && !isFocused) return null;
  const route = descriptor.route.name;
  const isLeaving = !isFocused && route === leavingRoute;
  const isVisible = isFocused || isLeaving;
  // The Screen must stay a direct child of the native ScreenContainer, and it
  // must never be frozen itself: react-native-screens' `freezeOnBlur` wraps the
  // Screen (including its `style`) in DelayedFreeze, whose flag lags one tick.
  // Switching away, back and away again within that tick froze a tab on the
  // stale flag before `display: "none"` was committed, so two tabs stayed
  // visible and split the height. Only the page content is frozen here
  // (TabContentFreeze), so the Screen's visibility style always commits.
  return (
    <Screen
      key={descriptor.route.key}
      enabled={detachInactiveScreens}
      activityState={isVisible ? 2 : 0}
      freezeOnBlur={false}
      style={[
        styles.screen,
        isFocused ? styles.focused : isLeaving ? styles.leaving : styles.unfocused,
      ]}
    >
      <TabPagerPage pager={pager} route={route}>
        {/* Tabs first opened from the navbar arrive by sliding in; their
            content does not play the page entrance on top of the slide. */}
        <LayoutAnimationConfig skipEntering={route !== initialRoute}>
          <TabContentFreeze frozen={!isVisible}>
            <AmountPrivacyPage
              id={descriptor.route.key ?? descriptor.route.name}
            >
              {descriptor.render()}
            </AmountPrivacyPage>
          </TabContentFreeze>
        </LayoutAnimationConfig>
      </TabPagerPage>
    </Screen>
  );
}

/**
 * Freezes a hidden tab's content one tick after it is hidden, so the hide
 * commits first. Unlike react-native-screens' DelayedFreeze it never freezes
 * on a flag left over from an earlier blur: the settled flag is cleared as
 * soon as the tab is shown, and it only counts while the tab is still hidden.
 */
function TabContentFreeze({
  frozen,
  children,
}: {
  frozen: boolean;
  children: ReactNode;
}) {
  const [settled, setSettled] = useState(false);
  if (!frozen && settled) {
    setSettled(false);
  }
  useEffect(() => {
    if (!frozen) return;
    const id = setTimeout(() => setSettled(true), 0);
    return () => clearTimeout(id);
  }, [frozen]);
  return <Freeze freeze={frozen && settled}>{children}</Freeze>;
}

export function TabShell() {
  return (
    <Tabs options={{ backBehavior: "initialRoute" }}>
      {/* Declares the tab routes; the visible bar is BottomNavigation. */}
      <TabList style={styles.hidden}>
        {navigationItems.map((item) => (
          <TabTrigger key={item.id} name={item.id} href={item.href} />
        ))}
      </TabList>
      <TabShellContent />
    </Tabs>
  );
}

function TabShellContent() {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { isRTL } = useAppLocalization();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const router = useRouter();
  const activeItem = getTabFromPathname(pathname);
  const tabActions = useTabActionRegistry();
  const tabEntries = useTabEntryRegistry();
  const { switchTab } = useTabTrigger({ name: activeItem });
  const { values: pager, leavingRoute, prepare, start } = useTabPager();
  const [initialRoute] = useState(() => tabRouteName(activeItem));

  useEffect(() => {
    pager.distance.set(width + MOTION_SHAPE.pageGap);
  }, [pager, width]);

  // The new tab is committed (and mounted, on a first visit): slide now.
  useEffect(() => {
    start();
  }, [activeItem, start]);

  function handleTabChange(tabId: TabId) {
    if (tabId === activeItem) return;
    // Pages enter from the side of the tab that was pressed. The navbar
    // mirrors in RTL, so the slide does too.
    const towardsEnd = tabIndex(tabId) > tabIndex(activeItem);
    prepare(
      tabRouteName(activeItem),
      tabRouteName(tabId),
      isRTL ? !towardsEnd : towardsEnd,
    );
    switchTab(tabId, {});
  }

  function handleActionPress(tabId: TabId, actionKey: ViewInstance | null) {
    // Editors grow out of the action button and shrink back into it.
    if (tabId === "home") {
      navigateFromView(actionKey, () => router.push("/transactions/create"));
      return;
    }
    if (tabId === "accounts") {
      navigateFromView(actionKey, () => router.push("/accounts/create"));
      return;
    }
    const screenAction = tabActions.get(tabId);
    if (screenAction) {
      screenAction();
      return;
    }
    const action =
      tabId === "reports"
        ? t("navigation.actions.reviewPeriod")
        : t("navigation.actions.searchTransactions");
    AppAlert.alert(action, t("navigation.actions.unavailable", { action }));
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          <TabActionProvider registry={tabActions}>
            <TabEntryProvider registry={tabEntries}>
              <AmountPrivacyProvider>
                <TabSlot
                  renderFn={(descriptor, props) =>
                    renderTabScreen(descriptor, props, {
                      pager,
                      leavingRoute,
                      initialRoute,
                    })
                  }
                />
              </AmountPrivacyProvider>
            </TabEntryProvider>
          </TabActionProvider>
        </View>

        <BottomNavigation
          activeItem={activeItem}
          onActionPress={handleActionPress}
          onChange={handleTabChange}
        />
      </View>
      <ProjectionPrewarm activeTab={activeItem} />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: "none" },
  screen: { flex: 1, position: "relative", height: "100%" },
  focused: { zIndex: 1, display: "flex", flexShrink: 0, flexGrow: 1 },
  unfocused: { zIndex: -1, display: "none", flexShrink: 1, flexGrow: 0 },
  // Laid over the focused tab's area while the two pages slide past each other.
  leaving: {
    zIndex: 0,
    display: "flex",
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
