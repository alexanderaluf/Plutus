import { BlurTargetView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAmountVisibility } from "@/shared/lib/use-currency-format";
import { useReorderKey } from "@/shared/lib/use-list-order";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
  type ListViewToken,
} from "react-native";
import Reanimated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useLocalData } from "@/data/local-data-provider";
import {
  createHomeTransactionRows,
  type HomeRow,
  type HomeSection,
} from "@/data/selectors/home-section-selectors";
import { useProfiles } from "@/features/profile/profile-provider";
import { Text } from "@/shared/ui/app-text";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { GlassSegmentedControl } from "@/shared/ui/glass-segmented-control";
import { TAB_HEADER_HEIGHT, TabHeader } from "@/shared/navigation/tab-header";
import { useTabEntrance } from "@/shared/navigation/tab-entry";
import {
  entranceAnimation,
  listEntranceDelay,
} from "@/shared/ui/entrance-motion";
import {
  CollapsingHeader,
  CollapsingHeaderSpacer,
  useCollapsingHeader,
} from "@/shared/ui/collapsing-header";

import { useCategoryClock } from "@/features/categories/use-category-clock";
import { TransactionDetailSheet } from "@/features/transactions/transaction-detail-sheet";
import { BudgetListHeader, BudgetOverviewCard } from "./components/budget-card";
import {
  CategoryListHeader,
  CategoryListRow,
} from "./components/category-list";
import { OverviewCarousel } from "./components/overview-carousel";
import {
  RecurringHomeHeader,
  RecurringHomeRow,
} from "./components/recurring-home-section";
import { IndexedTransactionRow } from "./components/transaction-list";
import { TransactionDateHeader } from "./components/transaction-date-header";
import { TransactionMonthSelector } from "./components/transaction-month-selector";
import { financialMonth } from "@/data/model/financial-month";
import {
  createTransactionProjector,
  selectTransactionPeriod,
  transactionPeriodBounds,
  type TransactionIndexEntry,
} from "@/data/selectors/transaction-selectors";
import type { Transaction } from "./types";
import { createVisibleRowFade } from "./visible-row-fade";
import { VisibleFadeRow } from "./components/visible-fade-row";
import { useHomeData } from "./use-home-data";

const HEADER_HEIGHT = TAB_HEADER_HEIGHT;
const SELECTOR_PINNED_TOP = 8;
const TRANSACTION_PAGE_SIZE = 30;
const EMPTY_ROWS: HomeRow[] = [];
const EMPTY_INDEX: TransactionIndexEntry[] = [];
const ROW_VIEWABILITY = { itemVisiblePercentThreshold: 1 };
const SECTION_FADE = {
  duration: 120,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
};

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { height: viewportHeight } = useWindowDimensions();
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const { activeProfile } = useProfiles();
  const { document, ensurePeriodLoaded } = useLocalData();
  const [transactionPage, setTransactionPage] = useState({
    key: "",
    limit: TRANSACTION_PAGE_SIZE,
  });
  const [sectionPage, setSectionPage] = useState({
    key: "",
    limit: TRANSACTION_PAGE_SIZE,
  });
  const [expandedBudgetId, setExpandedBudgetId] = useState<string | null>(null);
  const [monthOffset, setMonthOffset] = useState(0);
  const listRef = useRef<FlatList<HomeRow> | null>(null);
  // Persisted so hidden amounts stay hidden across restarts, and shared so the
  // toggle masks every amount in the app rather than just these cards.
  const { hidden: amountsHidden, toggle: toggleAmounts } =
    useAmountVisibility();
  const isBalanceVisible = !amountsHidden;
  const onToggleBalance = useCallback(
    () => void toggleAmounts(),
    [toggleAmounts],
  );
  const [overviewHeight, setOverviewHeight] = useState(300);
  const [section, setSection] = useState<HomeSection>("transactions");
  const [selectedTransactionId, setSelectedTransactionId] = useState<
    string | null
  >(null);
  const [selectorTop, setSelectorTop] = useState<number | null>(null);
  const [isSelectorSticky, setIsSelectorSticky] = useState(false);
  const blurTargetRef = useRef<ViewInstance | null>(null);
  const { headerHidden, onScroll, scrollY } = useCollapsingHeader();
  const sectionOpacity = useSharedValue(1);
  const sectionStyle = useAnimatedStyle(() => ({
    opacity: sectionOpacity.get(),
  }));
  const now = useCategoryClock();
  const [loadRetry, setLoadRetry] = useState(0);
  const homeData = useHomeData(
    document,
    activeProfile.currencyCode,
    now,
    section,
    loadRetry,
  );
  const transactionIndex = homeData.index ?? EMPTY_INDEX;
  const isSectionPending = homeData.pending;
  const sectionData = homeData.sectionData;
  // Opening the tab: overview, then the selector, then the section header
  // and the rows on screen. Choosing another section replays only its header
  // and rows, once its data is ready.
  const { entryKey, rowKey, rowEntering } = useTabEntrance("home", 2, {
    replayKey: isSectionPending ? `${section}:pending` : section,
    replayFirstRowSlot: 1,
  });
  useEffect(() => {
    if (!isSectionPending) sectionOpacity.set(withTiming(1, SECTION_FADE));
  }, [section, isSectionPending, sectionOpacity]);
  const { start: monthStart, end: monthEnd } = financialMonth(
    now,
    document._local.monthStartDay,
    monthOffset,
  );
  const { start: prevPrefetchStart, end: prevPrefetchEnd } = financialMonth(
    now,
    document._local.monthStartDay,
    monthOffset - 1,
  );
  const prevPrefetchStartTime = prevPrefetchStart.getTime();
  const prevPrefetchEndTime = prevPrefetchEnd.getTime();
  const projectTransaction = useMemo(
    () => createTransactionProjector(document, i18n.resolvedLanguage),
    [document, i18n.resolvedLanguage],
  );
  const monthStartTime = monthStart.getTime();
  const monthEndTime = monthEnd.getTime();
  useLayoutEffect(() => {
    void ensurePeriodLoaded?.(
      new Date(monthStartTime),
      new Date(monthEndTime),
    );
  }, [ensurePeriodLoaded, monthStartTime, monthEndTime]);
  useEffect(() => {
    void ensurePeriodLoaded?.(
      new Date(prevPrefetchStartTime),
      new Date(prevPrefetchEndTime),
    );
  }, [ensurePeriodLoaded, prevPrefetchStartTime, prevPrefetchEndTime]);
  const pageKey = `${activeProfile.id}:${monthStartTime}:${monthEndTime}`;
  const revealScope = section === "transactions" ? pageKey : activeProfile.id;
  // A new section/month visit resets reveal history, but pagination does not.
  const rowFade = useMemo(
    () => ({ scope: `${section}:${revealScope}`, ...createVisibleRowFade() }),
    [section, revealScope],
  );
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      console.log(
        "[HOMEDBG] viewable",
        viewableItems.length,
        viewableItems[0]?.index,
        viewableItems[viewableItems.length - 1]?.index,
      );
      rowFade.update(viewableItems);
    },
    [rowFade],
  );
  const pageLimit =
    transactionPage.key === pageKey
      ? transactionPage.limit
      : TRANSACTION_PAGE_SIZE;
  const monthTransactionCount = useMemo(
    () =>
      transactionPeriodBounds(
        transactionIndex,
        new Date(monthStartTime),
        new Date(monthEndTime),
      ).count,
    [transactionIndex, monthStartTime, monthEndTime],
  );
  const transactions = useMemo(
    () =>
      selectTransactionPeriod(
        transactionIndex,
        new Date(monthStartTime),
        new Date(monthEndTime),
        pageLimit,
      ),
    [transactionIndex, monthStartTime, monthEndTime, pageLimit],
  );
  const sectionPageKey = `${activeProfile.id}:${section}`;
  const sectionLimit =
    sectionPage.key === sectionPageKey
      ? sectionPage.limit
      : TRANSACTION_PAGE_SIZE;
  const rows = useMemo<HomeRow[]>(() => {
    if (isSectionPending) return EMPTY_ROWS;
    if (section === "transactions")
      return createHomeTransactionRows(transactions);
    return sectionData?.rows.slice(0, sectionLimit) ?? EMPTY_ROWS;
  }, [isSectionPending, section, transactions, sectionData, sectionLimit]);
  // Edited dates or a re-ranked budget re-sort rows that are already
  // mounted; a new key per reorder remounts them instead of moving native
  // views, which crashes Android release builds (see list-order.ts).
  const rowIds = useMemo(
    () => rows.map((row) => `${row.kind}:${row.id}`),
    [rows],
  );
  const rowOrderKey = useReorderKey(rowIds);
  useEffect(() => {
    console.log("[HOMEDBG] state", section, "rows", rows.length, "total", totalRows, "pending", isSectionPending, "orderKey", rowOrderKey);
  });
  const keyExtractor = useCallback(
    (row: HomeRow) => `${rowOrderKey}:${row.kind}:${row.id}`,
    [rowOrderKey],
  );
  const totalRows =
    section === "transactions"
      ? monthTransactionCount
      : (sectionData?.rows.length ?? 0);
  const loadMoreItems = useCallback(() => {
    if (isSectionPending || rows.length >= totalRows) return;
    const key = section === "transactions" ? pageKey : sectionPageKey;
    const setPage =
      section === "transactions" ? setTransactionPage : setSectionPage;
    setPage((current) => ({
      key,
      limit: Math.min(
        totalRows,
        (current.key === key ? current.limit : TRANSACTION_PAGE_SIZE) +
          TRANSACTION_PAGE_SIZE,
      ),
    }));
  }, [
    isSectionPending,
    rows.length,
    totalRows,
    section,
    pageKey,
    sectionPageKey,
  ]);
  const onTransactionPress = useCallback(
    (transaction: Transaction) => setSelectedTransactionId(transaction.id),
    [],
  );
  const onCategoryPress = useCallback(
    (category: { id: string }) => {
      router.push({
        pathname: "/categories/[id]",
        params: { id: category.id },
      });
    },
    [router],
  );
  const renderRow = useCallback(
    ({ item, index }: { item: HomeRow; index: number }) => (
      <VisibleFadeRow
        rowKey={keyExtractor(item)}
        controller={rowFade}
        style={[
          item.kind !== "category" &&
            item.kind !== "transaction" &&
            item.kind !== "date" &&
            styles.rowGap,
        ]}
      >
        {/* Remounted on each navbar entry so its entrance replays. */}
        <Reanimated.View key={rowKey} entering={rowEntering(index)}>
        {item.kind === "date" ? (
          <TransactionDateHeader
            timestamp={item.timestamp}
            now={now}
            isFirst={index === 0}
          />
        ) : item.kind === "transaction" ? (
          <View
            className={`border-x border-border bg-surface px-4 ${
              item.first ? "rounded-t-[24px] border-t pt-1" : ""
            } ${item.last ? "rounded-b-[24px] border-b pb-1" : ""}`}
            style={{ borderCurve: "continuous" }}
          >
            <IndexedTransactionRow
              entry={item.entry}
              project={projectTransaction}
              showBorder={!item.last}
              onPress={onTransactionPress}
            />
          </View>
        ) : item.kind === "category" ? (
          <CategoryListRow
            row={item}
            total={
              sectionData?.section === "categories"
                ? sectionData.totals.get(item.id)
                : undefined
            }
            fallbackCurrency={activeProfile.currencyCode}
            onPress={onCategoryPress}
          />
        ) : item.kind === "budget" ? (
          <BudgetOverviewCard
            budget={item.budget}
            expanded={expandedBudgetId === item.id}
            onToggle={() =>
              setExpandedBudgetId((current) =>
                current === item.id ? null : item.id,
              )
            }
          />
        ) : (
          <RecurringHomeRow event={item.event} />
        )}
        </Reanimated.View>
      </VisibleFadeRow>
    ),
    [
      projectTransaction,
      now,
      onTransactionPress,
      rowFade,
      sectionData,
      activeProfile.currencyCode,
      onCategoryPress,
      expandedBudgetId,
      rowEntering,
      rowKey,
      keyExtractor,
    ],
  );
  const onPreviousMonth = useCallback(() => {
    setSelectedTransactionId(null);
    setTransactionPage({ key: "", limit: TRANSACTION_PAGE_SIZE });
    setMonthOffset((offset) => offset - 1);
  }, []);
  const onNextMonth = useCallback(() => {
    setSelectedTransactionId(null);
    setTransactionPage({ key: "", limit: TRANSACTION_PAGE_SIZE });
    setMonthOffset((offset) => Math.min(0, offset + 1));
  }, []);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    scrollY.setValue(0);
  }, [pageKey, scrollY]);
  const onSectionChange = useCallback(
    (next: HomeSection) => {
      if (next === section) return;
      // When switching from a scrolled section, start the new content directly
      // below the pinned controls rather than retaining a deep list offset.
      if (isSelectorSticky && selectorTop !== null) {
        const offset = Math.max(
          0,
          selectorTop - (insets.top + SELECTOR_PINNED_TOP),
        );
        listRef.current?.scrollToOffset({ offset, animated: false });
        scrollY.setValue(offset);
      }
      setSelectedTransactionId(null);
      setTransactionPage({ key: "", limit: TRANSACTION_PAGE_SIZE });
      setSectionPage({ key: "", limit: TRANSACTION_PAGE_SIZE });
      setExpandedBudgetId(null);
      setSection(next);
    },
    [
      section,
      sectionOpacity,
      isSelectorSticky,
      selectorTop,
      insets.top,
      scrollY,
    ],
  );
  const overview = homeData.overview;

  const selectedTransaction = useMemo(() => {
    if (!selectedTransactionId) return null;
    const entry = transactions.find(
      (transaction) => transaction.id === selectedTransactionId,
    );
    return entry ? projectTransaction(entry) : null;
  }, [transactions, selectedTransactionId, projectTransaction]);
  const monthSelector = (blurTarget?: typeof blurTargetRef) =>
    section === "transactions" ? (
      <TransactionMonthSelector
        blurTarget={blurTarget}
        start={monthStart}
        end={monthEnd}
        isCurrent={monthOffset === 0}
        dateFormat={document._local.dateFormat}
        onPrevious={onPreviousMonth}
        onNext={onNextMonth}
      />
    ) : null;
  const selectorOptions = [
    {
      label: t("home.sectionSelector.transactions"),
      value: "transactions",
    },
    {
      label: t("home.sectionSelector.categories"),
      value: "categories",
    },
    { label: t("home.sectionSelector.budgets"), value: "budgets" },
    { label: t("home.sectionSelector.recurring"), value: "recurring" },
  ] as const;

  useEffect(() => {
    if (selectorTop === null) return;

    const stickyThreshold = selectorTop - (insets.top + SELECTOR_PINNED_TOP);
    let previousSticky: boolean | undefined;
    const listener = scrollY.addListener(({ value }) => {
      const nextSticky = value >= stickyThreshold;
      if (nextSticky === previousSticky) return;
      previousSticky = nextSticky;
      setIsSelectorSticky(nextSticky);
    });

    return () => scrollY.removeListener(listener);
  }, [insets.top, scrollY, selectorTop]);

  return (
    <>
      <View style={styles.fill}>
        <BlurTargetView ref={blurTargetRef} style={styles.fill}>
          {/* Preserve the measured overview and selector across section/month
              changes. Remounting collapses the carousel until its next layout. */}
          <Animated.FlatList
            ref={listRef}
            key={activeProfile.id}
            data={rows}
            renderItem={renderRow}
            keyExtractor={keyExtractor}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={ROW_VIEWABILITY}
            initialNumToRender={10}
            maxToRenderPerBatch={4}
            windowSize={5}
            updateCellsBatchingPeriod={50}
            onEndReached={loadMoreItems}
            onLayout={(e) => console.log("[HOMEDBG] layout", Math.round(e.nativeEvent.layout.height))}
            onContentSizeChange={(w, h) => console.log("[HOMEDBG] content", Math.round(h), "rows", rows.length)}
            onScrollEndDrag={(e) => console.log("[HOMEDBG] dragEnd", Math.round(e.nativeEvent.contentOffset.y), Math.round(e.nativeEvent.contentSize.height), Math.round(e.nativeEvent.layoutMeasurement.height))}
            onMomentumScrollEnd={(e) => console.log("[HOMEDBG] momentumEnd", Math.round(e.nativeEvent.contentOffset.y), Math.round(e.nativeEvent.contentSize.height), Math.round(e.nativeEvent.layoutMeasurement.height))}
            onEndReachedThreshold={0.5}
            removeClippedSubviews={false}
            contentInsetAdjustmentBehavior="never"
            ListEmptyComponent={
              homeData.error ? (
                <View
                  accessibilityRole="alert"
                  className="items-center gap-3 rounded-[24px] border border-border bg-surface p-6"
                  style={{ borderCurve: "continuous" }}
                >
                  <View
                    className="size-11 items-center justify-center rounded-2xl bg-surface-secondary"
                    style={{ borderCurve: "continuous" }}
                  >
                    <FilledIcon name="help" size={20} tone="danger" />
                  </View>
                  <Text className="text-center font-manrope-semibold text-[14px] leading-[20px] text-danger">
                    {t("home.loadError")}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setLoadRetry((retry) => retry + 1)}
                    className="min-h-10 items-center justify-center rounded-full border border-border bg-surface-secondary px-4"
                    style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
                  >
                    <Text className="font-manrope-semibold text-[13px] leading-[18px] text-accent">
                      {t("home.retryLoad")}
                    </Text>
                  </Pressable>
                </View>
              ) : isSectionPending ? (
                <View
                  accessibilityState={{ busy: true }}
                  style={styles.loading}
                >
                  <ActivityIndicator
                    accessibilityLabel={t(`home.sectionSelector.${section}`)}
                  />
                </View>
              ) : section === "transactions" ? (
                <Reanimated.View style={sectionStyle}>
                  <View
                    className="items-center gap-2.5 rounded-[24px] border border-border bg-surface px-6 py-8"
                    style={{ borderCurve: "continuous" }}
                  >
                    <View
                      className="size-11 items-center justify-center rounded-2xl bg-surface-secondary"
                      style={{ borderCurve: "continuous" }}
                    >
                      <FilledIcon name="receipt" size={20} tone="muted" />
                    </View>
                    <Text className="text-center font-sans text-[14px] leading-[20px] text-muted">
                      {t("home.monthSelector.empty")}
                    </Text>
                  </View>
                </Reanimated.View>
              ) : (
                <Reanimated.View style={sectionStyle}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push(
                        section === "categories"
                          ? "/categories"
                          : section === "budgets"
                            ? "/budgets"
                            : "/recurring",
                      )
                    }
                    className="flex-row items-center gap-3.5 rounded-[24px] border border-border bg-surface p-4"
                    style={({ pressed }) => ({
                      opacity: pressed ? 0.68 : 1,
                      borderCurve: "continuous",
                    })}
                  >
                    <View
                      className="size-11 shrink-0 items-center justify-center rounded-2xl bg-surface-secondary"
                      style={{ borderCurve: "continuous" }}
                    >
                      <FilledIcon
                        name={
                          section === "categories"
                            ? "tag"
                            : section === "budgets"
                              ? "chart-donut-variant"
                              : "event-repeat"
                        }
                        size={20}
                        tone="accent"
                      />
                    </View>
                    <Text className="min-w-0 flex-1 font-sans text-[13px] leading-[19px] text-muted">
                      {t(`home.${section}.empty`)}
                    </Text>
                    <FilledIcon name="chevron-right" size={18} tone="muted" />
                  </Pressable>
                </Reanimated.View>
              )
            }
            contentContainerStyle={[
              styles.content,
              {
                paddingBottom: 160 + insets.bottom,
                // Keep short/loading sections tall enough to retain the dock's
                // scroll anchor while deferred content is being prepared.
                minHeight:
                  viewportHeight +
                  Math.max(
                    0,
                    (selectorTop ?? 0) - (insets.top + SELECTOR_PINNED_TOP),
                  ),
              },
            ]}
            keyboardShouldPersistTaps="handled"
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View>
                <CollapsingHeaderSpacer height={HEADER_HEIGHT} />
                <View style={styles.headerGap} />
                {homeData.error && rows.length > 0 ? (
                  <View
                    accessibilityRole="alert"
                    className="mb-4 flex-row items-center justify-between gap-3 rounded-[22px] border border-border bg-surface p-3.5"
                    style={{ borderCurve: "continuous" }}
                  >
                    <Text className="min-w-0 flex-1 font-manrope-semibold text-[13px] leading-[18px] text-danger">
                      {t("home.loadError")}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      className="min-h-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-secondary px-3"
                      style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
                      onPress={() => setLoadRetry((retry) => retry + 1)}
                    >
                      <Text className="font-manrope-semibold text-[12px] leading-[16px] text-accent">
                        {t("home.retryLoad")}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                <View
                  accessibilityState={{ busy: homeData.overviewRefreshing }}
                  onLayout={({ nativeEvent: { layout } }) => {
                    if (overview)
                      setOverviewHeight((current) =>
                        current === layout.height ? current : layout.height,
                      );
                  }}
                >
                  {overview ? (
                    <Reanimated.View
                      key={`overview:${entryKey}`}
                      entering={entranceAnimation()}
                    >
                      <OverviewCarousel
                        key={activeProfile.id}
                        overview={overview}
                        now={now}
                        isBalanceVisible={isBalanceVisible}
                        onToggleBalance={onToggleBalance}
                      />
                    </Reanimated.View>
                  ) : (
                    <View
                      style={{ height: overviewHeight }}
                      accessibilityState={{ busy: true }}
                    >
                      <ActivityIndicator />
                    </View>
                  )}
                </View>
                <View style={styles.sectionGap} />
                <View
                  onLayout={({ nativeEvent: { layout } }) => {
                    setSelectorTop((current) =>
                      current === layout.y ? current : layout.y,
                    );
                  }}
                  collapsable={false}
                  pointerEvents={isSelectorSticky ? "none" : "auto"}
                  accessibilityElementsHidden={isSelectorSticky}
                  importantForAccessibility={
                    isSelectorSticky ? "no-hide-descendants" : "auto"
                  }
                  style={[
                    styles.selectorSpacer,
                    isSelectorSticky && styles.hiddenSelectorSpacer,
                  ]}
                >
                  <Reanimated.View
                    key={`selector:${entryKey}`}
                    entering={entranceAnimation(listEntranceDelay(0))}
                  >
                    <GlassSegmentedControl
                      accessibilityLabel={t(
                        "home.sectionSelector.accessibilityLabel",
                      )}
                      fitLabels
                      minHeight={44}
                      options={selectorOptions}
                      tabPaddingHorizontal={4}
                      textSize={12}
                      value={section}
                      onChange={onSectionChange}
                    />
                    {monthSelector()}
                  </Reanimated.View>
                </View>
                <Reanimated.View style={sectionStyle}>
                  <Reanimated.View
                    key={rowKey}
                    entering={rowEntering(-1)}
                  >
                  {isSectionPending ||
                  section === "transactions" ? null : sectionData?.section ===
                    "categories" ? (
                    <CategoryListHeader />
                  ) : sectionData?.section === "budgets" ? (
                    <BudgetListHeader />
                  ) : sectionData?.section === "recurring" ? (
                    <RecurringHomeHeader
                      paid={sectionData.paid}
                      remaining={sectionData.remaining}
                      fallbackCurrency={activeProfile.currencyCode}
                    />
                  ) : null}
                  </Reanimated.View>
                </Reanimated.View>
              </View>
            }
          />
        </BlurTargetView>
        <CollapsingHeader
          height={HEADER_HEIGHT}
          horizontalInset={20}
          headerHidden={headerHidden}
          scrollY={scrollY}
        >
          <TabHeader />
        </CollapsingHeader>
        {isSelectorSticky ? (
          <View
            style={[
              styles.selectorDock,
              { top: insets.top + SELECTOR_PINNED_TOP },
            ]}
          >
            <GlassSegmentedControl
              accessibilityLabel={t("home.sectionSelector.accessibilityLabel")}
              blurTarget={blurTargetRef}
              fitLabels
              minHeight={44}
              options={selectorOptions}
              tabPaddingHorizontal={4}
              textSize={12}
              value={section}
              onChange={onSectionChange}
            />
            {monthSelector(blurTargetRef)}
          </View>
        ) : null}
      </View>
      {selectedTransaction ? (
        <TransactionDetailSheet
          transaction={selectedTransaction}
          onDismiss={() => setSelectedTransactionId(null)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 160 },
  headerGap: { height: 16 },
  sectionGap: { height: 20 },
  rowGap: { marginBottom: 12 },
  loading: { minHeight: 80, alignItems: "center", justifyContent: "center" },
  selectorSpacer: { paddingBottom: 16 },
  hiddenSelectorSpacer: { opacity: 0 },
  selectorDock: {
    left: 12,
    position: "absolute",
    right: 12,
    zIndex: 20,
  },
});
