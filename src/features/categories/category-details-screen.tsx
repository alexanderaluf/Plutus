import {
  EdgeToEdgeFlatList,
  EdgeToEdgeLayout,
} from "@/shared/ui/edge-to-edge-layout";
import { useReorderKey } from "@/shared/lib/use-list-order";
import Animated from "react-native-reanimated";
import { categoryEntrance, categoryLayout } from "./components/category-motion";
import { CategoryDeleteSheet } from "./components/category-delete-sheet";
import type { Category } from "@/data/selectors/category-selectors";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button } from "@/shared/ui/clerk/button";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { queryScopedTransactionsAsync } from "@/data/database/fast-store-client";
import { getDocumentWindowState } from "@/data/database/month-index";
import { useLocalData } from "@/data/local-data-provider";
import type { BackupDocument } from "@/data/model/backup-document";
import { categoryFamily } from "@/data/model/category-record";
import type { JsonObject } from "@/data/model/json";
import {
  accountPeriodRange,
  selectCategories,
  selectCategoryTransactions,
} from "@/data/selectors/document-selectors";
import { AccountPeriodSelector } from "@/features/accounts/components/account-period-selector";
import type { AccountPeriod } from "@/features/accounts/types";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppDate } from "@/shared/lib/use-app-date";
import { Text } from "@/shared/ui/app-text";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { ClerkEmptyState, IconKey } from "@/shared/ui/clerk/controls";
import { Hairline } from "@/shared/ui/clerk/surfaces";
import { TrayRowCell } from "@/shared/ui/clerk/tray-list";
import { FilledIcon } from "@/shared/ui/filled-icon";
import {
  CategoryBadge,
  CategoryChip,
  CategoryHeader,
} from "./components/category-ui";
import { useCategoryClock } from "./use-category-clock";
import { useListEntrance } from "@/shared/ui/page-entrance";

export function CategoryDetailsScreen() {
  const { formatCurrency } = useCurrencyFormat();
  const { formatDate, formatDateRange } = useAppDate();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { document, ensurePeriodLoaded } = useLocalData();
  const windowState = getDocumentWindowState(document);
  const isPartial = Boolean(windowState?.isPartial);
  const [scopedState, setScopedState] = useState<{
    doc: BackupDocument;
    idsKey: string;
    rows: JsonObject[];
  } | null>(null);
  const now = useCategoryClock();
  const [selected, setSelected] = useState<string | null>(null);
  const [period, setPeriod] = useState<AccountPeriod>("Monthly");
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [allTime, setAllTime] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const isDeleting = deleteTarget !== null;
  const categories = useMemo(() => selectCategories(document), [document]);
  const category = categories.find((item) => item.id === id);
  const family = useMemo(
    () => categoryFamily(document.categories, id),
    [document.categories, id],
  );
  const familyIds = useMemo(() => [...family], [family]);
  const idsKey = familyIds.join("\u0000");

  useEffect(() => {
    if (!isPartial || familyIds.length === 0) return;
    let active = true;
    void queryScopedTransactionsAsync(document, {
      kind: "category",
      ids: familyIds,
    }).then((rows) => {
      if (active && rows) {
        setScopedState({ doc: document, idsKey, rows });
      }
    });
    return () => {
      active = false;
    };
  }, [document, isPartial, familyIds, idsKey]);

  const scopedDocument = useMemo(
    () =>
      scopedState &&
      scopedState.doc === document &&
      scopedState.idsKey === idsKey
        ? { ...document, transactions: scopedState.rows }
        : document,
    [scopedState, document, idsKey],
  );

  const members = categories.filter((item) => family.has(item.id));
  const transactions = useMemo(
    () => selectCategoryTransactions(scopedDocument, id),
    [scopedDocument, id],
  );
  const { start, end } = accountPeriodRange(period, anchor ?? now);
  const startTime = start.getTime();
  const endTime = end.getTime();
  useLayoutEffect(() => {
    if (!allTime && isPartial) {
      void ensurePeriodLoaded?.(new Date(startTime), new Date(endTime));
    }
  }, [ensurePeriodLoaded, allTime, isPartial, startTime, endTime]);
  const selectedId = members.some((item) => item.id === selected)
    ? selected
    : null;
  const visible = transactions.filter(
    (transaction) =>
      (!selectedId || transaction.categoryId === selectedId) &&
      (allTime ||
        (transaction.timestamp != null &&
          transaction.timestamp >= start.getTime() &&
          transaction.timestamp < end.getTime())),
  );
  // A new key per reorder remounts moved rows instead of moving native
  // views, which crashes Android release builds (see list-order.ts).
  const rowOrderKey = useReorderKey(visible.map((item) => item.id));
  // Header, chips, period row, then the transactions. Choosing another
  // sub-category, period length or period replays the transactions.
  const { rowKey, rowEntering } = useListEntrance(3, {
    replayKey: `${selectedId}:${period}:${allTime ? "all" : startTime}`,
  });
  const theme = useAppThemeColors();
  function movePeriod(direction: number) {
    const next = new Date(start);
    if (period === "Yearly") next.setFullYear(next.getFullYear() + direction);
    else if (period === "Monthly") next.setMonth(next.getMonth() + direction);
    else
      next.setDate(next.getDate() + direction * (period === "Weekly" ? 7 : 1));
    setAnchor(next);
    setAllTime(false);
  }
  return (
    <EdgeToEdgeLayout
      header={
        <CategoryHeader
          title={category?.name ?? t("categories.details.title")}
          disabled={isDeleting}
        >
          {category && (
            <>
              {/* Subcategories cannot have subcategories of their own. */}
              {!category.parentId && (
                <Button
                  isIconOnly
                  variant="ghost"
                  isDisabled={isDeleting}
                  accessibilityLabel={t("categories.details.addChild")}
                  onPress={() =>
                    router.push({
                      pathname: "/categories/create",
                      params: { parentId: id, type: String(category.type) },
                    })
                  }
                >
                  <FilledIcon name="plus" size={19} />
                </Button>
              )}
              <Button
                isIconOnly
                variant="ghost"
                isDisabled={isDeleting}
                accessibilityLabel={t("categories.details.deleteAccessibility")}
                onPress={() => setDeleteTarget(category)}
              >
                <FilledIcon name="delete" size={18} tone="danger" />
              </Button>
            </>
          )}
        </CategoryHeader>
      }
      // Sub-category and period filters stay pinned while the title hides.
      headerDock={
        category && (
          <View className="bg-background">
            <Animated.View entering={categoryEntrance(1)}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 7 }}
              >
                <CategoryChip
                  selected={!selectedId}
                  onPress={() => setSelected(null)}
                />
                {members.map((member) => (
                  <CategoryChip
                    key={member.id}
                    category={member}
                    selected={selectedId === member.id}
                    onPress={() => setSelected(member.id)}
                    onLongPress={
                      member.id !== id
                        ? () => setDeleteTarget(member)
                        : undefined
                    }
                  />
                ))}
              </ScrollView>
            </Animated.View>
            <Animated.View
              entering={categoryEntrance(2)}
              className="mx-4 flex-row items-center rounded-[14px] p-1.5"
              style={[
                { backgroundColor: theme.surface },
                elevation("raised", theme.isDark),
              ]}
            >
              <IconKey
                accessibilityLabel={t("categories.details.previousPeriod")}
                icon="chevron-left"
                onPress={() => movePeriod(-1)}
                size={36}
              />
              <Pressable
                accessibilityRole="button"
                className="min-h-9 flex-1 items-center justify-center"
                onPress={() => setAllTime((value) => !value)}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Text variant="mono">
                  {allTime
                    ? t("categories.details.allHistory")
                    : formatDateRange(start, new Date(end.getTime() - 1))}
                </Text>
              </Pressable>
              <IconKey
                accessibilityLabel={t("categories.details.nextPeriod")}
                icon="chevron-right"
                onPress={() => movePeriod(1)}
                size={36}
              />
            </Animated.View>
            <Text
              className="px-5 pb-1.5 pt-2"
              style={{ fontSize: 12.5 }}
              tone="secondary"
              variant="caption"
            >
              {selectedId
                ? t("categories.details.directTransactions")
                : t("categories.details.includesChildren")}
            </Text>
          </View>
        )
      }
      footer={
        category && (
          <>
            <Animated.View
              entering={categoryEntrance(2)}
              className="flex-row items-center justify-end gap-3 px-5 py-3"
            >
              <Button
                isDisabled={isDeleting}
                onPress={() =>
                  router.push({
                    pathname: "/categories/[id]/edit",
                    params: { id: selectedId ?? id },
                  })
                }
                size="lg"
                className="px-6"
              >
                <FilledIcon color="#ffffff" name="pencil" size={17} />
                <Button.Label>
                  {selectedId && selectedId !== id
                    ? t("categories.details.editChild")
                    : t("categories.details.edit")}
                </Button.Label>
              </Button>
            </Animated.View>
            <Animated.View
              entering={categoryEntrance(2)}
              className="px-4 pb-2"
            >
              <AccountPeriodSelector
                value={period}
                onChange={(value) => {
                  setPeriod(value);
                  setAllTime(false);
                }}
              />
            </Animated.View>
          </>
        )
      }
    >
      {(contentInsets) => (
        <>
          {!category ? (
            <Text className="p-6 font-sans text-base text-muted">
              {t("categories.details.unavailable")}
            </Text>
          ) : (
            <>
              <EdgeToEdgeFlatList
                data={visible}
                keyExtractor={(item) => `${item.id}:${rowKey}:${rowOrderKey}`}
                initialNumToRender={16}
                maxToRenderPerBatch={14}
                updateCellsBatchingPeriod={16}
                windowSize={7}
                contentContainerStyle={{
                  paddingTop: contentInsets.top + 8,
                  flexGrow: 1,
                  paddingHorizontal: 16,
                  paddingBottom: contentInsets.bottom + 24,
                }}
                renderItem={({ item, index }) => (
                  <Animated.View
                    entering={rowEntering(index)}
                    layout={categoryLayout}
                  >
                    <TrayRowCell
                      capped
                      first={index === 0}
                      last={index === visible.length - 1}
                    >
                      {index > 0 ? <Hairline inset={62} /> : null}
                      <View className="flex-row items-center gap-3 px-3.5 py-2.5">
                        <CategoryBadge
                          small
                          category={
                            categories.find(
                              (member) => member.id === item.categoryId,
                            ) ?? category
                          }
                        />
                        <View className="min-w-0 flex-1">
                          <Text numberOfLines={1} variant="bodyMedium">
                            {item.name}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 12.5, lineHeight: 17 }}
                            tone="secondary"
                            variant="caption"
                          >
                            {item.categoryName} · {item.accountName}
                          </Text>
                          <Text tone="secondary" variant="monoSm">
                            {item.timestamp == null
                              ? t("categories.details.unknownDate")
                              : formatDate(new Date(item.timestamp))}
                          </Text>
                        </View>
                        <Text
                          className="max-w-[42%] shrink-0"
                          numberOfLines={1}
                          style={{ fontVariant: ["tabular-nums"] }}
                          tone={item.type === 1 ? "success" : "foreground"}
                          variant="cardTitle"
                        >
                          {item.type === 0 ? "−" : item.type === 1 ? "+" : ""}
                          {formatCurrency(item.amount, item.currencyCode)}
                        </Text>
                      </View>
                    </TrayRowCell>
                  </Animated.View>
                )}
                ListEmptyComponent={
                  <Animated.View
                    key={rowKey}
                    entering={rowEntering(0)}
                    className="pt-4"
                  >
                    <ClerkEmptyState
                      description={t("categories.details.emptyDescription")}
                      icon="receipt"
                      title={t("categories.details.emptyTitle")}
                    />
                  </Animated.View>
                }
              />
            </>
          )}
          {deleteTarget && (
            <CategoryDeleteSheet
              category={deleteTarget}
              onDismiss={() => setDeleteTarget(null)}
              onDeleted={(deletedId) => {
                setDeleteTarget(null);
                if (deletedId === id) router.dismissTo("/categories");
                else setSelected(null);
              }}
            />
          )}
        </>
      )}
    </EdgeToEdgeLayout>
  );
}
