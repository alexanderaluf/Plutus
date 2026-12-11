import { memo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import type { createTransactionProjector } from "@/data/selectors/transaction-selectors";
import { IndexedTransactionRow } from "@/features/home/components/transaction-list";
import type { Transaction } from "@/features/home/types";
import { useAppDate } from "@/shared/lib/use-app-date";
import { ClerkEmptyState } from "@/shared/ui/clerk/controls";
import { TrayHeaderCell, TrayRowCell } from "@/shared/ui/clerk/tray-list";
import type { FilledIconName } from "@/shared/ui/filled-icon";

import type { SearchRow } from "../search-rows";

type DayRow = Extract<SearchRow, { kind: "day" }>;
type TransactionRow = Extract<SearchRow, { kind: "transaction" }>;

export const SearchDayHeader = memo(function SearchDayHeader({
  row,
  todayKey,
  yesterdayKey,
}: {
  row: DayRow;
  todayKey: string;
  yesterdayKey: string;
}) {
  const { t, i18n } = useTranslation();
  const { formatDate } = useAppDate();
  const label = !row.date
    ? t("common.unknownDate")
    : row.dayKey === todayKey
      ? t("search.results.today")
      : row.dayKey === yesterdayKey
        ? t("search.results.yesterday")
        : `${row.date.toLocaleDateString(i18n.resolvedLanguage, {
            weekday: "long",
          })} · ${formatDate(row.date)}`;

  return <TrayHeaderCell title={label} />;
});

/** One cell of a day card: corners and dividers depend on its position. */
export const SearchTransactionCell = memo(function SearchTransactionCell({
  row,
  project,
  onPress,
  capped = false,
}: {
  row: TransactionRow;
  /** True when results are not grouped by day, so no header opens the tray. */
  capped?: boolean;
  project: ReturnType<typeof createTransactionProjector>;
  onPress: (transaction: Transaction) => void;
}) {
  return (
    <TrayRowCell capped={capped} first={row.first} last={row.last}>
      <View className="px-3">
        <IndexedTransactionRow
          entry={row.entry}
          project={project}
          showBorder={!row.last}
          onPress={onPress}
        />
      </View>
    </TrayRowCell>
  );
});

export function SearchEmptyState({
  icon,
  title,
  description,
}: {
  icon: FilledIconName;
  title: string;
  description: string;
}) {
  return <ClerkEmptyState description={description} icon={icon} title={title} />;
}
