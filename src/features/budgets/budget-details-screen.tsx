import {
  EdgeToEdgeLayout,
  EdgeToEdgeScrollView,
} from "@/shared/ui/edge-to-edge-layout";
import { haptics } from "@/shared/lib/haptics";
import { useReorderKey } from "@/shared/lib/use-list-order";
import { queryScopedTransactionsAsync } from "@/data/database/fast-store-client";
import { getDocumentWindowState } from "@/data/database/month-index";
import { useLocalData } from "@/data/local-data-provider";
import type { BackupDocument } from "@/data/model/backup-document";
import { budgetDraft } from "@/data/model/budget-record";
import type { JsonObject } from "@/data/model/json";
import { budgetPeriodRange } from "@/data/selectors/budget-selectors";
import { BottomSafeAreaGradient } from "@/shared/ui/safe-area-gradients";
import {
  belongsToProfile,
  categoryFamily,
  identity,
} from "@/data/model/category-record";
import { selectBudgets } from "@/data/selectors/document-selectors";
import { useCategoryClock } from "@/features/categories/use-category-clock";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppDate } from "@/shared/lib/use-app-date";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { HeaderDots } from "@/shared/ui/clerk/backgrounds";
import { ClerkEmptyState } from "@/shared/ui/clerk/controls";
import { SheetHeader } from "@/shared/ui/clerk/sheet";
import { CodePill, Keycap, RecordTile, SectionLabel } from "@/shared/ui/clerk/surfaces";
import { RecordIcon } from "@/shared/ui/record-icon";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { AppBottomSheetPortal } from "@/shared/ui/app-bottom-sheet-portal";
import { useBottomSheetInitialPositionFix } from "@/shared/ui/use-bottom-sheet-initial-position-fix";
import { useRouter } from "expo-router";
import { Button } from "@/shared/ui/clerk/button";
import { BottomSheet } from "@/shared/ui/app-bottom-sheet";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, I18nManager, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reanimated from "react-native-reanimated";
import {
  EntranceSections,
  EntranceView,
  useListEntrance,
} from "@/shared/ui/page-entrance";
import {
  BudgetChart,
  BudgetHeader,
  BudgetPanel,
  BudgetProgress,
  BudgetSummary,
  BudgetToggle,
} from "./components/budget-ui";
import {
  CollapsingHeader,
  CollapsingHeaderSpacer,
  useCollapsingHeader,
} from "@/shared/ui/collapsing-header";

export function BudgetDetailsScreen({ id }: { id: string }) {
  const { formatCurrency } = useCurrencyFormat();
  const { formatDate, formatDateRange } = useAppDate();
  const { t } = useTranslation();
  const { document, ensurePeriodLoaded, updateDocument } = useLocalData(),
    now = useCategoryClock();
  const router = useRouter(),
    insets = useSafeAreaInsets(),
    c = useAppThemeColors();
  const windowState = getDocumentWindowState(document);
  const isPartial = Boolean(windowState?.isPartial);
  const [scopedState, setScopedState] = useState<{
    doc: BackupDocument;
    id: string;
    rows: JsonObject[];
  } | null>(null);
  const rawRecord = useMemo(
    () =>
      document.budgets.find(
        (b) => identity(b) === id && belongsToProfile(document, b),
      ),
    [document, id],
  );
  const draft = useMemo(
    () => (rawRecord ? budgetDraft(rawRecord) : null),
    [rawRecord],
  );
  useLayoutEffect(() => {
    if (!isPartial || !draft) return;
    const { start, end } = budgetPeriodRange(draft, now);
    void ensurePeriodLoaded?.(start, end);
  }, [isPartial, draft, now, ensurePeriodLoaded]);
  useEffect(() => {
    if (!isPartial || !draft) return;
    const catIds = draft.categories.length
      ? draft.includeSubcategories
        ? [
            ...new Set(
              draft.categories.flatMap((cid) => [
                ...categoryFamily(document.categories, cid),
              ]),
            ),
          ]
        : draft.categories
      : [];
    const scope = catIds.length
      ? ({ kind: "category", ids: catIds } as const)
      : draft.accounts.length
        ? ({ kind: "account", ids: draft.accounts } as const)
        : null;
    if (!scope) return;
    let active = true;
    void queryScopedTransactionsAsync(document, scope).then((rows) => {
      if (active && rows) {
        setScopedState({ doc: document, id, rows });
      }
    });
    return () => {
      active = false;
    };
  }, [isPartial, draft, document, id]);
  const scopedDocument = useMemo(
    () =>
      scopedState && scopedState.doc === document && scopedState.id === id
        ? { ...document, transactions: scopedState.rows }
        : document,
    [scopedState, document, id],
  );
  const budget = useMemo(
    () => selectBudgets(scopedDocument, now).find((b) => b.id === id),
    [scopedDocument, now, id],
  );
  // A new key per reorder remounts moved rows instead of moving native
  // views, which crashes Android release builds (see list-order.ts).
  const rowOrderKey = useReorderKey(
    useMemo(() => budget?.transactions.map((t) => t.id) ?? [], [budget]),
  );
  const [sheet, setSheet] = useState<"delete" | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [showOnHome, setShowOnHome] = useState(() => budget?.showOnHome ?? false);
  const { bindSheet: bindDeleteSheet, ...deleteSheetInitialPositionFix } =
    useBottomSheetInitialPositionFix(
    sheet === "delete",
  );
  const saving = useRef(false);
  const { headerHidden, onScroll, scrollY } = useCollapsingHeader();
  // Summary cards enter one by one, then the transactions below them.
  const { rowEntering } = useListEntrance(7);
  async function mutate(action: "delete" | "home", value?: boolean) {
    if (saving.current) return;
    saving.current = true;
    const previousShowOnHome = showOnHome;
    if (action === "delete") setBusy(true);
    else setShowOnHome(value === true);
    setError("");
    try {
      await updateDocument((current) => {
        const record = current.budgets.find((b) => identity(b) === id);
        if (!record || !belongsToProfile(current, record))
          throw new Error(t("budgets.details.unavailableError"));
        return {
          ...current,
          budgets:
            action === "delete"
              ? current.budgets.filter((b) => identity(b) !== id)
              : current.budgets.map((b) =>
                  identity(b) === id
                    ? {
                        ...b,
                        showOnHome: value === true,
                        updatedAt: new Date().toISOString(),
                      }
                    : b,
                ),
        };
      });
      if (action === "delete") haptics.destructive();
      else haptics.commit();
      if (action === "delete") {
        setSheet(null);
        router.replace("/budgets");
      }
    } catch (reason) {
      if (action === "home") setShowOnHome(previousShowOnHome);
      setError(
        reason instanceof Error
          ? reason.message
          : t("budgets.details.updateError"),
      );
    } finally {
      saving.current = false;
      if (action === "delete") setBusy(false);
    }
  }
  if (!budget)
    return (
      <EdgeToEdgeLayout>
        <EdgeToEdgeScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24 }}
        >
          <BudgetHeader title={t("budgets.details.title")} />
          <Text className="p-5 text-muted">
            {t("budgets.details.unavailableError")}
          </Text>
        </EdgeToEdgeScrollView>
      </EdgeToEdgeLayout>
    );
  const b = budget;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <HeaderDots />
      <Animated.FlatList
        data={b.transactions}
        keyExtractor={(t) => `${rowOrderKey}:${t.id}`}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 100 + insets.bottom,
          gap: 8,
        }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <EntranceSections startSlot={-1} className="gap-3 pb-3 pt-3">
            <CollapsingHeaderSpacer />
            <BudgetSummary budget={b} />
            <BudgetPanel>
              <BudgetToggle
                title={t("budgets.details.showBudget")}
                description={t("budgets.details.showBudgetHelp")}
                value={showOnHome}
                disabled={busy}
                onChange={(v) => mutate("home", v)}
              />
            </BudgetPanel>
            {!!error && (
              <Text accessibilityRole="alert" className="px-3 text-danger">
                {error}
              </Text>
            )}
            <BudgetChart budget={b} />
            <BudgetPanel>
              <View className="flex-row items-center gap-3">
                <Keycap icon="chart-donut-variant" />
                <Text className="flex-1" variant="cardTitle">
                  {t("budgets.details.categoryBreakdown")}
                </Text>
              </View>
              {b.breakdown.map((cat) => (
                <View key={cat.id} className="flex-row items-center gap-3">
                  <RecordTile color={cat.color} size={36}>
                    <RecordIcon
                      color={cat.color}
                      name={cat.icon}
                      pathData={cat.iconPath}
                      size={17}
                    />
                  </RecordTile>
                  <View className="min-w-0 flex-1 gap-1.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        className="min-w-0 flex-1"
                        numberOfLines={1}
                        variant="bodyMedium"
                      >
                        {cat.name}
                      </Text>
                      <Text
                        style={{ fontVariant: ["tabular-nums"] }}
                        variant="bodyMedium"
                      >
                        {formatCurrency(cat.amount, b.currencyCode)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <View className="flex-1">
                        <BudgetProgress
                          percent={
                            b.tracked ? (cat.amount / b.tracked) * 100 : 0
                          }
                          color={cat.color}
                        />
                      </View>
                      <Text tone="secondary" variant="monoSm">
                        {b.tracked
                          ? Math.round((cat.amount / b.tracked) * 100)
                          : 0}
                        %
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
              {!b.breakdown.length && (
                <Text tone="secondary" variant="caption">
                  {t("budgets.details.noCategoryActivity")}
                </Text>
              )}
            </BudgetPanel>
            <BudgetPanel>
              <Text variant="mono">
                {formatDateRange(
                  b.range.start,
                  new Date(b.range.end.getTime() - 1),
                )}
              </Text>
              <Text tone="secondary" variant="caption">
                {t("budgets.details.matchingTransactions", {
                  count: b.transactions.length,
                  currency: b.currencyCode,
                })}
              </Text>
              {b.excludedCurrencyCount > 0 && (
                <Text tone="secondary" variant="caption">
                  {t("budgets.details.excludedCurrency", {
                    count: b.excludedCurrencyCount,
                  })}
                </Text>
              )}
              {b.notes.length > 0 && (
                <Text variant="body">
                  {b.notes}
                </Text>
              )}
            </BudgetPanel>
            <View className="pt-3">
              <SectionLabel
                trailing={<CodePill>{b.transactions.length}</CodePill>}
              >
                {t("budgets.details.transactions")}
              </SectionLabel>
            </View>
          </EntranceSections>
        }
        renderItem={({ item: t, index }) => (
          <Reanimated.View
            entering={rowEntering(index)}
            className="clerk-card flex-row items-center gap-3 px-4 py-3"
          >
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} variant="bodyMedium">
                {t.name}
              </Text>
              <Text
                numberOfLines={1}
                style={{ fontSize: 12.5, lineHeight: 17 }}
                tone="secondary"
                variant="caption"
              >
                {t.categoryName} · {t.accountName}
              </Text>
              <Text className="mt-0.5" tone="secondary" variant="monoSm">
                {formatDate(new Date(t.timestamp))}
              </Text>
            </View>
            <Text
              className="max-w-[45%] shrink-0"
              numberOfLines={1}
              style={{ fontVariant: ["tabular-nums"] }}
              variant="cardTitle"
            >
              {formatCurrency(t.amount, b.currencyCode)}
            </Text>
          </Reanimated.View>
        )}
        ListEmptyComponent={
          <ClerkEmptyState
            description={t("budgets.details.noTransactions")}
            icon="receipt"
          />
        }
      />
      <CollapsingHeader
        headerHidden={headerHidden}
        scrollY={scrollY}
        topInset={insets.top}
      >
        <BudgetHeader
          title={t("budgets.details.title")}
          disabled={busy}
          horizontalPadding={0}
        >
          <Button
            isDisabled={busy}
            variant="ghost"
            isIconOnly
            accessibilityLabel={t("budgets.details.addTransaction")}
            onPress={() =>
              router.push({
                pathname: "/transactions/create",
                params: { budgetId: b.id },
              })
            }
          >
            <FilledIcon name="plus" size={19} />
          </Button>
          <Button
            isDisabled={busy}
            variant="ghost"
            isIconOnly
            accessibilityLabel={t("budgets.details.deleteAccessibility")}
            onPress={() => setSheet("delete")}
          >
            <FilledIcon name="delete" size={18} tone="danger" />
          </Button>
        </BudgetHeader>
      </CollapsingHeader>
      <BottomSafeAreaGradient fadeHeight={124} />
      <EntranceView
        slot={1}
        style={{
          position: "absolute",
          ...(I18nManager.isRTL ? { left: 20 } : { right: 20 }),
          bottom: Math.max(insets.bottom, 12),
        }}
      >
        <Button
          isDisabled={busy}
          size="lg"
          className="px-6"
          onPress={() =>
            router.push({ pathname: "/budgets/[id]/edit", params: { id } })
          }
        >
          <FilledIcon color="#ffffff" name="pencil" size={17} />
          <Button.Label>{t("budgets.details.edit")}</Button.Label>
        </Button>
      </EntranceView>
      <BottomSheet
        isOpen={sheet === "delete"}
        onOpenChange={(open) => {
          if (!open && !busy) setSheet(null);
        }}
      >
        <AppBottomSheetPortal
          isOpen={sheet === "delete"}
          unstable_accessibilityContainerViewIsModal
        >
          <BottomSheet.Overlay isCloseOnPress={!busy} />
          <BottomSheet.Content
            ref={bindDeleteSheet}
            containerStyle={deleteSheetInitialPositionFix.containerStyle}
            onChange={deleteSheetInitialPositionFix.onChange}
            topInset={insets.top}
            enablePanDownToClose={!busy}
            enableHandlePanningGesture={!busy}
            enableContentPanningGesture={!busy}
            contentContainerClassName="px-5 pb-0 pt-2"
            backgroundClassName="rounded-t-[22px] bg-overlay"
            handleIndicatorClassName="h-1 w-9 bg-muted/40"
          >
            <View
              className="gap-5"
              style={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}
            >
              <SheetHeader
                description={t("budgets.details.deleteDescription", {
                  name: b.name,
                })}
                icon="delete"
                danger
                title={t("budgets.details.deleteTitle")}
              />
              {!!error && (
                <Text accessibilityRole="alert" className="text-danger">
                  {error}
                </Text>
              )}
              <View className="flex-row gap-3">
                <Button
                  variant="tertiary"
                  className="flex-1"
                  isDisabled={busy}
                  onPress={() => setSheet(null)}
                >
                  <Button.Label>{t("budgets.common.cancel")}</Button.Label>
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  isDisabled={busy}
                  accessibilityState={{ busy }}
                  onPress={() => mutate("delete")}
                >
                  <Button.Label>
                    {busy
                      ? t("budgets.details.deleting")
                      : t("budgets.details.deleteBudget")}
                  </Button.Label>
                </Button>
              </View>
            </View>
          </BottomSheet.Content>
        </AppBottomSheetPortal>
      </BottomSheet>
    </View>
  );
}
