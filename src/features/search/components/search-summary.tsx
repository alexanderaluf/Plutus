import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import type {
  SearchOutcome,
  SearchSort,
} from "@/data/selectors/search-selectors";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { Text } from "@/shared/ui/app-text";
import {
  ClerkShellCard,
  CodePill,
  Hairline,
  Keycap,
} from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

function Metric({
  icon,
  label,
  value,
  tone,
  divider = false,
}: {
  icon: FilledIconName;
  label: string;
  value: string;
  tone: "success" | "foreground" | "danger";
  divider?: boolean;
}) {
  // One full-width row per metric: long amounts get the whole line instead of
  // a third of it, so they are never clipped (Android ignores font shrinking).
  return (
    <View>
      <View className="min-h-12 flex-row items-center gap-3 px-3.5 py-2">
        <Keycap icon={icon} size={28} iconSize={14} />
        <Text className="flex-1" numberOfLines={1} tone="secondary" variant="caption">
          {label}
        </Text>
        <Text
          selectable
          className="shrink"
          style={{ fontVariant: ["tabular-nums"] }}
          tone={tone}
          variant="cardTitle"
        >
          {value}
        </Text>
      </View>
      {divider ? <Hairline inset={54} /> : null}
    </View>
  );
}

type SearchSummaryProps = {
  outcome: SearchOutcome;
  sort: SearchSort;
  onSortPress: () => void;
};

export function SearchSummary({
  outcome,
  sort,
  onSortPress,
}: SearchSummaryProps) {
  const { t, i18n } = useTranslation();
  const { formatBalance, formatCurrency } = useCurrencyFormat();
  const count = (value: number) =>
    new Intl.NumberFormat(i18n.resolvedLanguage).format(value);

  return (
    <ClerkShellCard
      footer={
        outcome.transfers > 0 ? (
          <View className="min-h-6 flex-row items-center gap-2">
            <FilledIcon name="swap-horizontal" size={14} tone="muted" />
            <Text
              className="min-w-0 flex-1"
              style={{ fontSize: 12.5 }}
              tone="secondary"
              variant="caption"
            >
              {t("search.summary.transfers", {
                count: outcome.transfers,
                formattedCount: count(outcome.transfers),
              })}
            </Text>
          </View>
        ) : undefined
      }
      innerClassName=""
    >
      <View className="flex-row items-center justify-between gap-3 p-3.5">
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1"
          variant="heading"
        >
          {t("search.results.matches", {
            count: outcome.total,
            formattedCount: count(outcome.total),
          })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("search.sort.title")}: ${t(`search.sort.${sort}`)}`}
          hitSlop={6}
          onPress={onSortPress}
          className="clerk-key h-9 flex-row items-center gap-1.5 px-3"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <FilledIcon name="sort" size={14} tone="muted" />
          <Text variant="chip">{t(`search.sort.${sort}`)}</Text>
        </Pressable>
      </View>

      {outcome.totals.map((totals) => (
        <View key={totals.currencyCode}>
          <Hairline />
          {outcome.totals.length > 1 ? (
            <View className="flex-row px-3.5 pt-3">
              <CodePill>{totals.currencyCode}</CodePill>
            </View>
          ) : null}
          <Metric
            icon="arrow-bottom-left"
            label={t("search.summary.income")}
            value={formatCurrency(totals.income, totals.currencyCode)}
            tone="success"
            divider
          />
          <Metric
            icon="arrow-top-right"
            label={t("search.summary.expenses")}
            value={formatCurrency(totals.expense, totals.currencyCode)}
            tone="foreground"
            divider
          />
          <Metric
            icon="wallet"
            label={t("search.summary.net")}
            value={formatBalance(totals.net, totals.currencyCode)}
            tone={totals.net < 0 ? "danger" : "foreground"}
          />
        </View>
      ))}
    </ClerkShellCard>
  );
}
