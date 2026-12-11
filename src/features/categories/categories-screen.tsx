import {
  EdgeToEdgeFlatList,
  EdgeToEdgeLayout,
} from "@/shared/ui/edge-to-edge-layout";
import { useReorderKey } from "@/shared/lib/use-list-order";
import { BottomSafeAreaGradient } from "@/shared/ui/safe-area-gradients";
import Animated from "react-native-reanimated";
import {
  categoryEntrance,
  categoryLayout,
  categoryExit,
} from "./components/category-motion";
import { useRouter } from "expo-router";
import { Button } from "@/shared/ui/clerk/button";
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { I18nManager, Pressable, View, type ViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalData } from "@/data/local-data-provider";
import { financialMonth } from "@/data/model/financial-month";
import type { CategoryType } from "@/data/model/category-record";
import {
  selectCategories,
  selectCategoryMonthlyTotals,
} from "@/data/selectors/document-selectors";
import type {
  Category,
  CategoryTotal,
} from "@/data/selectors/category-selectors";
import {
  BudgetOption,
  BudgetSheet,
} from "@/features/budgets/components/budget-ui";
import { useProfiles } from "@/features/profile/profile-provider";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { ClerkEmptyState, MetricBar } from "@/shared/ui/clerk/controls";
import {
  ClerkShellCard,
  Hairline,
  RecordTile,
  TrayCard,
  TrayFamily,
} from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { TABULAR } from "@/shared/ui/form-ui";
import { RecordIcon } from "@/shared/ui/record-icon";
import { CategoryHeader, CategoryTypeSelector } from "./components/category-ui";
import {
  buildCategoryTree,
  sortCategories,
  summarizeMonth,
  type CategorySort,
} from "./lib/category-list-helpers";
import { useCategoryClock } from "./use-category-clock";
import { useListEntrance } from "@/shared/ui/page-entrance";

/** Expense reads red and income green, as everywhere else in the app. */
function useTypeColor(type: CategoryType) {
  const theme = useAppThemeColors();
  return type === 1 ? theme.success : theme.foreground;
}

function Amounts({
  total,
  color,
  large = false,
}: {
  total: { amount: number; currencyCode: string }[];
  color: string;
  large?: boolean;
}) {
  const { formatCurrency } = useCurrencyFormat();
  return (
    <View className={large ? "gap-0.5" : "items-end gap-0.5"}>
      {total.map(({ amount, currencyCode }) => (
        <Text
          key={currencyCode}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          className={
            large
              ? "font-manrope-bold text-[32px] leading-[39px] tracking-[-1px]"
              : "font-manrope-semibold text-[14.5px] leading-[19px]"
          }
          style={{ ...TABULAR, color, writingDirection: "ltr" }}
        >
          {formatCurrency(amount, currencyCode)}
        </Text>
      ))}
    </View>
  );
}

function ShareBar({ share, color }: { share: number; color: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="mt-1.5"
    >
      <MetricBar color={color} height={5} value={Math.max(share, 0.02)} />
    </View>
  );
}

/**
 * One category line. Identity on the start side (icon, name, description),
 * this month's numbers on the end side (amount, then how many transactions).
 */
function CategoryRow({
  category,
  total,
  share,
  child = false,
  onPress,
}: {
  category: Category;
  total: CategoryTotal | undefined;
  share: number | null;
  child?: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const typeColor = useTypeColor(category.type);
  const count = total?.count ?? 0;
  const amounts = Object.entries(total?.amounts ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currencyCode, amount]) => ({ currencyCode, amount }));
  const badge = child ? 30 : 40;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("categories.list.openWithTransactions", {
        name: category.name,
        count,
      })}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: child ? 9 : 12,
        paddingStart: 14,
        paddingEnd: 14,
        backgroundColor: pressed ? theme.surfaceSecondary : "transparent",
      })}
    >
      <RecordTile color={category.color} size={badge}>
        <RecordIcon
          name={category.icon}
          pathData={category.iconPath}
          color={category.color}
          size={Math.round(badge * 0.47)}
        />
      </RecordTile>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          numberOfLines={1}
          variant={child ? "bodyMedium" : "cardTitle"}
        >
          {category.name}
        </Text>
        {category.description ? (
          <Text numberOfLines={1} className="text-[12.5px] leading-[17px] text-foreground-secondary">
            {category.description}
          </Text>
        ) : null}
        {share !== null && count > 0 && (
          <ShareBar share={share} color={category.color} />
        )}
      </View>
      <View className="max-w-[42%] items-end gap-0.5">
        {count > 0 && <Amounts total={amounts} color={typeColor} />}
        <Text numberOfLines={1} className="text-[12px] leading-[16px] text-foreground-secondary">
          {count
            ? t("categories.list.transactionCount", { count })
            : t("categories.list.noTransactions")}
        </Text>
      </View>
    </Pressable>
  );
}

export function CategoriesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useAppThemeColors();
  const blurTargetRef = useRef<ViewInstance | null>(null);
  const { document, ensurePeriodLoaded } = useLocalData();
  const { activeProfile } = useProfiles();
  const now = useCategoryClock();
  const { start: monthStart, end: monthEnd } = financialMonth(
    now,
    document._local.monthStartDay,
    0,
  );
  const monthStartTime = monthStart.getTime();
  const monthEndTime = monthEnd.getTime();
  useLayoutEffect(() => {
    void ensurePeriodLoaded?.(
      new Date(monthStartTime),
      new Date(monthEndTime),
    );
  }, [ensurePeriodLoaded, monthStartTime, monthEndTime]);
  const [type, setType] = useState<CategoryType>(0);
  const [sort, setSort] = useState<CategorySort>("original");
  const [sheet, setSheet] = useState<"sort" | "info" | null>(null);
  const typeLabels = [
    t("categories.common.types.expense"),
    t("categories.common.types.income"),
    t("categories.common.types.transfer"),
  ] as const;
  const categories = useMemo(() => selectCategories(document), [document]);
  const totals = useMemo(
    () => selectCategoryMonthlyTotals(document, now),
    [document, now],
  );
  const { roots, children } = useMemo(
    () => buildCategoryTree(categories.filter((c) => c.type === type)),
    [categories, type],
  );
  const summary = summarizeMonth(roots, totals);
  const sortedRoots = sortCategories(roots, sort, totals);
  // Sorting by amount re-ranks mounted cards (and their sub-rows) after a
  // save. A new key per reorder remounts them instead of moving native views,
  // which crashes Android release builds (see list-order.ts).
  const rowOrderKey = useReorderKey(
    sortedRoots.flatMap((root) => [
      root.id,
      ...sortCategories(children.get(root.id) ?? [], sort, totals).map(
        (child) => `${root.id}/${child.id}`,
      ),
    ]),
  );
  // Header, then the summary card, then each category card. Switching the
  // expense/income/transfer selector replays the summary and the cards.
  const { rowKey, rowEntering } = useListEntrance(2, {
    replayKey: String(type),
    replayFirstRowSlot: 1,
  });
  const monthLabel = now.toLocaleDateString(i18n.resolvedLanguage, {
    month: "long",
    year: "numeric",
  });
  const openCategory = (id: string) =>
    router.push({ pathname: "/categories/[id]", params: { id } });
  const sortOptions: [CategorySort, string][] = [
    ["original", t("categories.list.sortOriginal")],
    ["name", t("categories.list.sortName")],
    ["amount", t("categories.list.sortAmount")],
  ];
  return (
    <EdgeToEdgeLayout
      header={
        <CategoryHeader title={t("categories.list.title")}>
          {roots.length > 1 && (
            <Button
              isIconOnly
              variant="ghost"
              accessibilityLabel={t("categories.list.sortTitle")}
              onPress={() => setSheet("sort")}
            >
              <FilledIcon
                name="sort"
                size={19}
                color={sort === "original" ? theme.foreground : theme.accent}
              />
            </Button>
          )}
          <Button
            isIconOnly
            variant="ghost"
            accessibilityLabel={t("categories.list.about")}
            onPress={() => setSheet("info")}
          >
            <FilledIcon name="help" size={19} />
          </Button>
        </CategoryHeader>
      }
      bottomFade={false}
    >
      {(contentInsets) => (
        <>
          <View ref={blurTargetRef} style={{ flex: 1 }}>
            <EdgeToEdgeFlatList
              data={sortedRoots}
              keyExtractor={(item) => `${rowOrderKey}:${item.id}`}
              contentContainerStyle={{
                paddingTop: contentInsets.top + 8,
                paddingHorizontal: 16,
                paddingBottom: 170 + insets.bottom,
                gap: 10,
                flexGrow: 1,
              }}
              ListHeaderComponent={
                roots.length ? (
                  <Animated.View
                    key={rowKey}
                    entering={rowEntering(-1)}
                    className="mb-1"
                  >
                    <ClerkShellCard
                      background={
                        <TopGlow
                          color={
                            type === 0
                              ? theme.dangerSolid
                              : type === 1
                                ? theme.successSolid
                                : undefined
                          }
                        />
                      }
                      footer={
                        <Text
                          style={{ fontSize: 12.5 }}
                          tone="secondary"
                          variant="captionMedium"
                        >
                          {summary.count
                            ? t("categories.list.transactionCount", {
                                count: summary.count,
                              })
                            : t("categories.list.noTransactions")}
                        </Text>
                      }
                      innerClassName="gap-1 p-4"
                    >
                      <Text tone="secondary" variant="captionMedium">
                        {typeLabels[type]} · {monthLabel}
                      </Text>
                      <Amounts
                        large
                        color={theme.foreground}
                        total={
                          summary.amounts.length
                            ? summary.amounts
                            : [
                                {
                                  amount: 0,
                                  currencyCode: activeProfile.currencyCode,
                                },
                              ]
                        }
                      />
                    </ClerkShellCard>
                  </Animated.View>
                ) : undefined
              }
              renderItem={({ item, index }) => {
                const kids = sortCategories(
                  children.get(item.id) ?? [],
                  sort,
                  totals,
                );
                return (
                  <Animated.View
                    entering={rowEntering(index)}
                    exiting={categoryExit}
                    layout={categoryLayout}
                  >
                    {kids.length ? (
                      <TrayFamily
                        header={
                          <CategoryRow
                            category={item}
                            total={totals.get(item.id)}
                            share={summary.share(totals.get(item.id))}
                            onPress={() => openCategory(item.id)}
                          />
                        }
                      >
                        {kids.map((child, childIndex) => (
                          <Fragment key={child.id}>
                            {childIndex > 0 ? <Hairline inset={56} /> : null}
                            <CategoryRow
                              child
                              category={child}
                              total={totals.get(child.id)}
                              share={null}
                              onPress={() => openCategory(child.id)}
                            />
                          </Fragment>
                        ))}
                      </TrayFamily>
                    ) : (
                      <TrayCard>
                        <CategoryRow
                          category={item}
                          total={totals.get(item.id)}
                          share={summary.share(totals.get(item.id))}
                          onPress={() => openCategory(item.id)}
                        />
                      </TrayCard>
                    )}
                  </Animated.View>
                );
              }}
              ListEmptyComponent={
                <Animated.View
                  key={rowKey}
                  entering={rowEntering(0)}
                >
                  <ClerkEmptyState
                    description={t("categories.list.emptyDescription")}
                    icon="tag"
                    title={t("categories.list.emptyTitle", {
                      type: typeLabels[type].toLocaleLowerCase(
                        i18n.resolvedLanguage,
                      ),
                    })}
                  />
                </Animated.View>
              }
            />
          </View>
          <BottomSafeAreaGradient />
          <Animated.View
            entering={categoryEntrance(1)}
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: Math.max(insets.bottom, 10),
              zIndex: 20,
            }}
          >
            <CategoryTypeSelector
              blurTarget={blurTargetRef}
              value={type}
              onChange={setType}
            />
          </Animated.View>
          <Animated.View
            entering={categoryEntrance(1)}
            style={{
              position: "absolute",
              left: I18nManager.isRTL ? 16 : undefined,
              right: I18nManager.isRTL ? undefined : 16,
              bottom: Math.max(insets.bottom, 10) + 66,
              zIndex: 20,
            }}
          >
            <Button
              isIconOnly
              accessibilityLabel={t("categories.list.add")}
              className="size-14"
              onPress={() =>
                router.push({
                  pathname: "/categories/create",
                  params: { type: String(type) },
                })
              }
            >
              <FilledIcon color="#ffffff" name="plus" size={23} weight={600} />
            </Button>
          </Animated.View>
          {sheet === "sort" && (
            <BudgetSheet
              title={t("categories.list.sortTitle")}
              onClose={() => setSheet(null)}
            >
              {sortOptions.map(([value, title]) => (
                <BudgetOption
                  key={value}
                  title={title}
                  selected={sort === value}
                  onPress={() => {
                    setSort(value);
                    setSheet(null);
                  }}
                />
              ))}
            </BudgetSheet>
          )}
          {sheet === "info" && (
            <BudgetSheet
              title={t("categories.list.about")}
              onClose={() => setSheet(null)}
            >
              <Text variant="body">
                {t("categories.list.aboutDescription")}
              </Text>
            </BudgetSheet>
          )}
        </>
      )}
    </EdgeToEdgeLayout>
  );
}
