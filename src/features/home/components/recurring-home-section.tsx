import { useAppDate } from "@/shared/lib/use-app-date";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import type { RecurringEvent } from "@/data/selectors/recurring-selectors";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { StatusBadge } from "@/shared/ui/clerk/controls";
import { ClerkShellCard, Keycap, RecordTile } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { RecordIcon } from "@/shared/ui/record-icon";

import { HomeSectionAction } from "./home-section-header";

type MoneyTotal = { amount: number; currencyCode: string };

function Amounts({
  values,
  fallbackCurrency,
  color,
}: {
  values: MoneyTotal[];
  fallbackCurrency: string;
  color: string;
}) {
  const { formatCurrency } = useCurrencyFormat();
  const totals = values.length
    ? values
    : [{ amount: 0, currencyCode: fallbackCurrency }];

  return (
    <View className="min-w-0 gap-1">
      {totals.map((total) => (
        <View
          key={total.currencyCode}
          className="flex-row items-baseline gap-1.5"
        >
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            numberOfLines={1}
            className="min-w-0 shrink font-manrope-bold text-[19px] leading-[23px]"
            style={{ color, fontVariant: ["tabular-nums"] }}
          >
            {formatCurrency(total.amount, total.currencyCode)}
          </Text>
          <Text className="shrink-0 font-manrope-medium text-[11px] leading-[15px] text-muted">
            {total.currencyCode}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function RecurringHomeHeader({
  paid,
  remaining,
  fallbackCurrency,
}: {
  paid: MoneyTotal[];
  remaining: MoneyTotal[];
  fallbackCurrency: string;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useAppThemeColors();

  return (
    <View className="mb-3">
      <HomeSectionAction
        label={t("home.recurring.manage")}
        onPress={() => router.push("/recurring")}
      />

      <View className="flex-row gap-3">
        <View className="clerk-card min-w-0 flex-1 justify-between gap-2.5 p-3.5">
          <View className="flex-row items-center gap-2">
            <Keycap icon="check" size={26} tone={theme.success} />
            <Text
              numberOfLines={2}
              className="min-w-0 flex-1 font-manrope-medium text-[12.5px] leading-[16px] text-foreground-secondary"
            >
              {t("home.recurring.paid")}
            </Text>
          </View>
          <Amounts
            values={paid}
            fallbackCurrency={fallbackCurrency}
            color={theme.success}
          />
        </View>

        <View className="clerk-card min-w-0 flex-1 justify-between gap-2.5 p-3.5">
          <View className="flex-row items-center gap-2">
            <Keycap icon="clock" size={26} tone={theme.danger} />
            <Text
              numberOfLines={2}
              className="min-w-0 flex-1 font-manrope-medium text-[12.5px] leading-[16px] text-foreground-secondary"
            >
              {t("home.recurring.remaining")}
            </Text>
          </View>
          <Amounts
            values={remaining}
            fallbackCurrency={fallbackCurrency}
            color={theme.danger}
          />
        </View>
      </View>
    </View>
  );
}

export function RecurringHomeRow({ event }: { event: RecurringEvent }) {
  const { formatCurrency } = useCurrencyFormat();
  const { formatDate } = useAppDate();
  const router = useRouter();
  const { t } = useTranslation();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const isOverdue = event.date.getTime() < startOfToday.getTime();

  const periodLabel = t(`recurring.periods.${event.recurring.period}`);
  const accountLabel =
    event.recurring.accountName && event.recurring.accountName !== "No account"
      ? `${event.currencyCode} · ${event.recurring.accountName}`
      : event.currencyCode;

  return (
    <Pressable
      key={`${event.recurring.id}:${event.date.toISOString()}`}
      accessibilityLabel={t("home.recurring.open", {
        name: event.recurring.name,
      })}
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: "/recurring/[id]",
          params: { id: event.recurring.id },
        })
      }
      style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
    >
      <ClerkShellCard
        footer={
          <View className="min-h-6 flex-row items-center gap-2">
            <FilledIcon
              name="calendar"
              size={13}
              tone={isOverdue ? "danger" : "muted"}
            />
            <Text
              className="min-w-0 flex-1"
              numberOfLines={1}
              style={{ fontSize: 12.5 }}
              tone={isOverdue ? "danger" : "secondary"}
              variant="captionMedium"
            >
              {t("home.recurring.due", { date: formatDate(event.date) })}
            </Text>
            {isOverdue ? (
              <StatusBadge label={t("recurring.overdue")} tone="danger" />
            ) : (
              <Text
                className="max-w-[50%] shrink"
                numberOfLines={1}
                style={{ fontSize: 12.5 }}
                tone="secondary"
                variant="caption"
              >
                {accountLabel}
              </Text>
            )}
          </View>
        }
        innerClassName="flex-row items-center gap-3 p-3.5"
      >
        <RecordTile color={event.recurring.color}>
          <RecordIcon
            name={event.recurring.icon}
            pathData={event.recurring.iconPath}
            size={19}
            color={event.recurring.color}
          />
        </RecordTile>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} variant="cardTitle">
            {event.recurring.name}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontSize: 12.5, lineHeight: 17 }}
            tone="secondary"
            variant="caption"
          >
            {periodLabel}
          </Text>
        </View>
        <Text
          adjustsFontSizeToFit
          className="max-w-[42%] shrink-0"
          minimumFontScale={0.75}
          numberOfLines={1}
          style={{ fontVariant: ["tabular-nums"] }}
          variant="cardTitle"
        >
          {formatCurrency(event.amount, event.currencyCode)}
        </Text>
      </ClerkShellCard>
    </Pressable>
  );
}
