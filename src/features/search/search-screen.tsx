import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  type FlatList,
  StyleSheet,
  View,
  type ListViewToken,
} from "react-native";
import Reanimated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getDocumentWindowState } from "@/data/database/month-index";
import type { BackupDocument } from "@/data/model/backup-document";
import { localDateKey } from "@/data/model/recurring-record";
import { useLocalData } from "@/data/local-data-provider";
import {
  countActiveFilters,
  DEFAULT_SEARCH_FILTERS,
  searchTransactions,
  selectSearchContext,
  type SearchFilters,
} from "@/data/selectors/search-selectors";
import { selectTransactionProjector } from "@/data/selectors/transaction-selectors";
import { useCategoryClock } from "@/features/categories/use-category-clock";
import { VisibleFadeRow } from "@/features/home/components/visible-fade-row";
import type { Transaction } from "@/features/home/types";
import { createVisibleRowFade } from "@/features/home/visible-row-fade";
import { useProfiles } from "@/features/profile/profile-provider";
import { TransactionDetailSheet } from "@/features/transactions/transaction-detail-sheet";
import {
  CollapsingHeader,
  CollapsingHeaderSpacer,
  useCollapsingHeader,
} from "@/shared/ui/collapsing-header";
import { useReorderKey } from "@/shared/lib/use-list-order";
import { HeaderDots } from "@/shared/ui/clerk/backgrounds";
import { TAB_HEADER_HEIGHT, TabHeader } from "@/shared/navigation/tab-header";
import { useTabEntrance } from "@/shared/navigation/tab-entry";
import {
  entranceAnimation,
  listEntranceDelay,
} from "@/shared/ui/entrance-motion";

import { ActiveFilters, CategoryShortcuts } from "./components/active-filters";
import { QuickFilters } from "./components/quick-filters";
import { SearchFilterSheet } from "./components/search-filter-sheet";
import {
  SearchDayHeader,
  SearchEmptyState,
  SearchTransactionCell,
} from "./components/search-results";
import { ScrollTopButton } from "./components/scroll-top-button";
import { SearchSummary } from "./components/search-summary";
import { SearchToolbar } from "./components/search-toolbar";
import {
  buildSearchRows,
  nextSearchWindow,
  SEARCH_PAGE_SIZE,
  type SearchRow,
} from "./search-rows";

const HEADER_HEIGHT = TAB_HEADER_HEIGHT;
// Tab bar clearance, matching TabPage.
const BOTTOM_INSET = 106;
// Page entry runs top to bottom: header sections first, then visible rows.
const ROW_RISE = 14;
const ROW_VIEWABILITY = { itemVisiblePercentThreshold: 1 };
const rowKey = (row: SearchRow) => row.key;

/** Header sections enter first: the search bar, then shortcuts, then summary. */
function sectionEntry(index: number) {
  return index === 0
    ? entranceAnimation()
    : entranceAnimation(listEntranceDelay(index - 1));
}

export function SearchScreen() {
  const { activeProfile } = useProfiles();
  // A profile switch starts a clean search rather than filtering by foreign ids.
  return <ProfileSearch key={activeProfile.id} />;
}

/**
 * Large histories are windowed in memory (only recent months are loaded), so
 * searching the UI document alone would miss older transactions. Load the
 * canonical document from SQLite in the background and search the loaded
 * window until it arrives; no loading state is shown for local data.
 */
function useSearchableDocument(
  document: BackupDocument,
  loadFullDocument: () => Promise<BackupDocument>,
) {
  const isPartial = getDocumentWindowState(document)?.isPartial === true;
  const [loaded, setLoaded] = useState<{
    source: BackupDocument;
    full: BackupDocument;
  } | null>(null);
  useEffect(() => {
    if (!isPartial) return;
    let cancelled = false;
    void loadFullDocument()
      .then((full) => {
        if (!cancelled) setLoaded({ source: document, full });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [document, isPartial, loadFullDocument]);
  return isPartial && loaded?.source === document ? loaded.full : document;
}

function ProfileSearch() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { document, loadFullDocument } = useLocalData();
  const searchDocument = useSearchableDocument(document, loadFullDocument);
  const { activeProfile } = useProfiles();
  const now = useCategoryClock(document);
  const { headerHidden, onScroll, scrollY } = useCollapsingHeader();
  // Rows visible on entry follow the three header sections.
  const { entryKey, rowEntering } = useTabEntrance("search", 2);
  const listRef = useRef<FlatList<SearchRow> | null>(null);
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_SEARCH_FILTERS);
  const [loaded, setLoaded] = useState(SEARCH_PAGE_SIZE);
  const [isSheetOpen, setSheetOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = useDeferredValue(filters.query);

  // Relation names are resolved once per document; typing only filters.
  // Shared per committed document, so it is usually pre-warmed while idle.
  const context = useMemo(
    () =>
      selectSearchContext(
        searchDocument,
        activeProfile.currencyCode,
        i18n.resolvedLanguage,
      ),
    [searchDocument, activeProfile.currencyCode, i18n.resolvedLanguage],
  );
  const project = useMemo(
    () => selectTransactionProjector(searchDocument, i18n.resolvedLanguage),
    [searchDocument, i18n.resolvedLanguage],
  );
  const applied = useMemo(() => ({ ...filters, query }), [filters, query]);
  const outcome = useMemo(
    () => searchTransactions(context, applied, now),
    [context, applied, now],
  );
  const countFor = useCallback(
    (draft: SearchFilters) => searchTransactions(context, draft, now).total,
    [context, now],
  );

  const update = useCallback((next: SearchFilters) => {
    setFilters(next);
    setLoaded(SEARCH_PAGE_SIZE);
  }, []);
  const activeCount = countActiveFilters(filters);
  const refinements =
    activeCount -
    (filters.types.length ? 1 : 0) -
    (filters.period !== "all" ? 1 : 0);
  const idle = !filters.query.trim() && activeCount === 0;
  const groupByDay = filters.sort === "newest" || filters.sort === "oldest";

  // Rows exist only for the loaded window and hold references, not view models.
  const rows = useMemo(
    () => buildSearchRows(outcome.entries, loaded, groupByDay),
    [outcome.entries, loaded, groupByDay],
  );
  // A new key per reorder remounts moved rows instead of moving native
  // views, which crashes Android release builds (see list-order.ts).
  const rowOrderKey = useReorderKey(
    useMemo(() => rows.map(rowKey), [rows]),
  );
  const keyExtractor = useCallback(
    (row: SearchRow) => `${rowOrderKey}:${row.key}`,
    [rowOrderKey],
  );
  const hasMore = loaded < outcome.total;
  const loadMore = useCallback(() => {
    setLoaded((current) =>
      current < outcome.total
        ? nextSearchWindow(current, outcome.total)
        : current,
    );
  }, [outcome.total]);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    const entry = outcome.entries.find((item) => item.id === selectedId);
    return entry ? project(entry) : null;
  }, [outcome.entries, selectedId, project]);
  const onTransactionPress = useCallback(
    (transaction: Transaction) => setSelectedId(transaction.id),
    [],
  );

  // One controller per visit. Only the rows visible on entry animate; rows
  // reached by scrolling or loading appear immediately.
  const [rowFade] = useState(() =>
    createVisibleRowFade(Date.now, {
      entryOnly: true,
    }),
  );
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) =>
      rowFade.update(viewableItems),
    [rowFade],
  );

  const todayKey = localDateKey(now);
  const yesterdayKey = localDateKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
  );
  const renderRow = useCallback(
    ({ item, index }: { item: SearchRow; index: number }) => (
      <VisibleFadeRow
        rowKey={keyExtractor(item)}
        controller={rowFade}
        rise={ROW_RISE}
      >
        {/* Remounted on each navbar entry so its entrance replays. */}
        <Reanimated.View key={entryKey} entering={rowEntering(index)}>
        {item.kind === "day" ? (
          <SearchDayHeader
            row={item}
            todayKey={todayKey}
            yesterdayKey={yesterdayKey}
          />
        ) : (
          <SearchTransactionCell
            capped={!groupByDay}
            row={item}
            project={project}
            onPress={onTransactionPress}
          />
        )}
        </Reanimated.View>
      </VisibleFadeRow>
    ),
    [
      rowFade,
      todayKey,
      yesterdayKey,
      project,
      groupByDay,
      onTransactionPress,
      rowEntering,
      entryKey,
      keyExtractor,
    ],
  );

  // Memoized without `loaded`, so growing the window re-renders only new
  // cells, never the search bar, selector and summary above them.
  const header = useMemo(
    () => (
      <View style={styles.header}>
        <CollapsingHeaderSpacer height={HEADER_HEIGHT} />
        <Reanimated.View
          key={`search:${entryKey}`}
          entering={sectionEntry(0)}
          className="gap-4"
        >
          <SearchToolbar
            value={filters.query}
            activeFilters={refinements}
            onChange={(value) => update({ ...filters, query: value })}
            onOpenFilters={() => setSheetOpen(true)}
          />
          <QuickFilters
            types={filters.types}
            period={filters.period}
            onTypesChange={(types) => update({ ...filters, types })}
            onPeriodChange={(period) => update({ ...filters, period })}
          />
          <ActiveFilters
            filters={filters}
            facets={context.facets}
            onChange={update}
          />
        </Reanimated.View>

        {idle &&
        (context.facts.length > 0 ||
          (getDocumentWindowState(document)?.totalTransactionCount ?? 0) >
            0) ? (
          <Reanimated.View
            key={`shortcuts:${entryKey}`}
            entering={sectionEntry(1)}
          >
            <CategoryShortcuts
              categories={context.facets.categories}
              onSelect={(id) => update({ ...filters, categories: [id] })}
            />
          </Reanimated.View>
        ) : null}

        <Reanimated.View
          key={`summary:${entryKey}`}
          entering={sectionEntry(2)}
        >
          {context.facts.length === 0 &&
          (getDocumentWindowState(document)?.totalTransactionCount ?? 0) ===
            0 ? (
            <SearchEmptyState
              icon="receipt"
              title={t("search.results.noDataTitle")}
              description={t("search.results.noDataDescription")}
            />
          ) : outcome.total === 0 ? (
            <SearchEmptyState
              icon="magnify-close"
              title={t("search.results.emptyTitle")}
              description={t("search.results.emptyDescription")}
            />
          ) : (
            <View style={groupByDay ? undefined : styles.summaryGap}>
              <SearchSummary
                outcome={outcome}
                sort={filters.sort}
                onSortPress={() => setSheetOpen(true)}
              />
            </View>
          )}
        </Reanimated.View>
      </View>
    ),
    [
      filters,
      refinements,
      update,
      context,
      idle,
      outcome,
      groupByDay,
      t,
      entryKey,
    ],
  );
  const footer = useMemo(
    () => (hasMore ? <View style={styles.footer} /> : undefined),
    [hasMore],
  );

  return (
    <>
      <View style={styles.fill}>
        <HeaderDots />
        <Animated.FlatList
          ref={listRef}
          data={rows}
          renderItem={renderRow}
          keyExtractor={keyExtractor}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={ROW_VIEWABILITY}
          ListHeaderComponent={header}
          ListFooterComponent={footer}
          // About four screens stay mounted on each side of the viewport, so
          // reversing direction finds rows ready; farther rows are released.
          // Batches of 10 every 30ms fill ahead of a fling without long frames.
          initialNumToRender={16}
          maxToRenderPerBatch={14}
          updateCellsBatchingPeriod={16}
          windowSize={7}
          // Add the next page two screens before the end: rows are local and
          // instant, so a normal scroll never reaches the spinner.
          onEndReached={loadMore}
          onEndReachedThreshold={2}
          removeClippedSubviews={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: BOTTOM_INSET + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        />
        <CollapsingHeader
          height={HEADER_HEIGHT}
          horizontalInset={20}
          headerHidden={headerHidden}
          scrollY={scrollY}
        >
          <TabHeader />
        </CollapsingHeader>
        <ScrollTopButton
          scrollY={scrollY}
          armed={loaded > SEARCH_PAGE_SIZE}
          onPress={() =>
            listRef.current?.scrollToOffset({ offset: 0, animated: true })
          }
        />
      </View>

      <SearchFilterSheet
        isOpen={isSheetOpen}
        filters={filters}
        facets={context.facets}
        countFor={countFor}
        onApply={(next) => {
          update(next);
          setSheetOpen(false);
          // New results start at their top rather than at a stale deep offset.
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
        }}
        onClose={() => setSheetOpen(false)}
      />
      {selected ? (
        <TransactionDetailSheet
          transaction={selected}
          onDismiss={() => setSelectedId(null)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: { gap: 28 },
  // Without day headers, the first card needs its own space below the summary.
  summaryGap: { marginBottom: 20 },
  footer: { minHeight: 64, alignItems: "center", justifyContent: "center" },
});
