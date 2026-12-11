import type {
  Category,
  CategoryTotal,
} from "@/data/selectors/category-selectors";
import type { HomeCategoryRow } from "@/data/selectors/home-section-selectors";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { Hairline, RecordTile } from "@/shared/ui/clerk/surfaces";
import { TrayHeaderCell, TrayRowCell } from "@/shared/ui/clerk/tray-list";
import { RecordIcon } from "@/shared/ui/record-icon";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { HomeSectionAction } from "./home-section-header";

export function CategoryListHeader() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <HomeSectionAction
      label={t("categories.list.manage")}
      onPress={() => router.push("/categories")}
    />
  );
}

export function CategoryListRow({
  row,
  total,
  fallbackCurrency,
  onPress,
}: {
  row: HomeCategoryRow;
  total?: CategoryTotal;
  fallbackCurrency: string;
  onPress: (category: Category) => void;
}) {
  const { formatCurrency } = useCurrencyFormat();
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { category, depth, last } = row;
  const amounts = Object.entries(total?.amounts ?? {});
  const displayAmounts = amounts.length
    ? amounts
    : ([[fallbackCurrency, 0]] as [string, number][]);
  const hasNonZero = displayAmounts.some(([, amount]) => amount !== 0);

  const toneColor =
    category.type === 1 ? theme.success : theme.foreground;
  const amountColor = hasNonZero ? toneColor : theme.muted;

  const txLabel = total?.count
    ? t("categories.list.transactionCount", { count: total.count })
    : t("categories.list.noTransactions");
  const subtitle = category.description
    ? total?.count
      ? `${category.description} · ${txLabel}`
      : category.description
    : txLabel;

  const isRoot = depth === 0;
  const content = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("categories.list.openWithTransactions", {
        name: category.name,
        count: total?.count ?? 0,
      })}
      onPress={() => onPress(category)}
      className="flex-row items-center gap-3 pe-3.5"
      style={({ pressed }) => ({
        opacity: pressed ? 0.68 : 1,
        paddingStart: isRoot ? 11 : 11 + (Math.min(depth, 5) - 1) * 16,
        paddingVertical: isRoot ? 11 : 9,
      })}
    >
      <RecordTile color={category.color} size={isRoot ? 38 : 30}>
        <RecordIcon
          name={category.icon}
          pathData={category.iconPath}
          color={category.color}
          size={isRoot ? 18 : 15}
        />
      </RecordTile>

      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} variant={isRoot ? "cardTitle" : "bodyMedium"}>
          {category.name}
        </Text>
        <Text
          numberOfLines={1}
          style={{ fontSize: 12.5, lineHeight: 17 }}
          tone="secondary"
          variant="caption"
        >
          {subtitle}
        </Text>
      </View>

      <View className="ms-2 max-w-[40%] shrink-0 items-end gap-0.5">
        {displayAmounts.map(([currency, amount]) => (
          <Text
            key={currency}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            numberOfLines={1}
            className="text-right font-manrope-semibold text-[14.5px] leading-[19px]"
            style={{ color: amountColor, fontVariant: ["tabular-nums"] }}
          >
            {formatCurrency(amount, currency)}
          </Text>
        ))}
      </View>
    </Pressable>
  );

  // A root with subcategories titles the tray that holds them.
  if (isRoot && !last)
    return (
      <TrayHeaderCell isFirst opensPanel>
        {content}
      </TrayHeaderCell>
    );
  return (
    <View collapsable={false} style={{ marginBottom: last ? 12 : 0 }}>
      <TrayRowCell capped={isRoot} first={isRoot} last={last}>
        {content}
        {last ? null : <Hairline inset={isRoot ? 0 : 52} />}
      </TrayRowCell>
    </View>
  );
}
