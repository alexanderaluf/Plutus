import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { selectRecurringSummary } from "@/data/selectors/recurring-selectors";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { elevation } from "@/shared/theme/elevation";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { ClerkShellCard, InsetTile, Keycap } from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import { TABULAR } from "@/shared/ui/form-ui";

type Summary = ReturnType<typeof selectRecurringSummary>;
type Money = { amount: number; currencyCode: string };
type Unit = "month" | "year";

function Amounts({
  values,
  signed = false,
  color,
  className,
}: {
  values: Money[];
  signed?: boolean;
  color: string;
  className: string;
}) {
  const { formatCurrency, formatSignedCurrency } = useCurrencyFormat();
  return (
    <View className="min-w-0 gap-0.5">
      {values.map((value) => (
        <Text
          key={value.currencyCode}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          className={className}
          style={{ ...TABULAR, color, writingDirection: "ltr" }}
        >
          {signed
            ? formatSignedCurrency(value.amount, value.currencyCode)
            : formatCurrency(value.amount, value.currencyCode)}
        </Text>
      ))}
    </View>
  );
}

function UnitToggle({
  value,
  onChange,
}: {
  value: Unit;
  onChange: (value: Unit) => void;
}) {
  const c = useAppThemeColors(),
    { t } = useTranslation();
  const options: [Unit, string][] = [
    ["month", t("recurring.periods.Monthly")],
    ["year", t("recurring.periods.Yearly")],
  ];
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row rounded-[9px] p-[3px]"
      style={{
        backgroundColor: c.isDark ? "#17171c" : "#eeeef1",
        borderColor: c.border,
        borderWidth: 1,
      }}
    >
      {options.map(([option, label]) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            hitSlop={6}
            className="rounded-md px-2.5 py-1"
            style={[
              {
                backgroundColor: selected
                  ? c.isDark
                    ? "#2a2a33"
                    : "#ffffff"
                  : "transparent",
              },
              selected ? elevation("thumb", c.isDark) : undefined,
            ]}
          >
            <Text
              style={{ color: selected ? c.foreground : c.foregroundSecondary }}
              variant="chip"
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Tile({
  label,
  icon,
  color,
  values,
}: {
  label: string;
  icon: FilledIconName;
  color: string;
  values: Money[];
}) {
  const c = useAppThemeColors();
  return (
    <InsetTile className="gap-1 px-3 py-2.5">
      <View className="flex-row items-center gap-1.5">
        <FilledIcon name={icon} size={14} color={color} />
        <Text
          numberOfLines={1}
          className="shrink font-manrope-medium text-[12px] leading-[16px] text-foreground-secondary"
        >
          {label}
        </Text>
      </View>
      <Amounts
        values={values}
        color={c.foreground}
        className="font-manrope-semibold text-[16px] leading-[21px]"
      />
    </InsetTile>
  );
}

/**
 * The page's one summary. It answers, in reading order: what do my schedules
 * add up to (net, then its income and expense parts), and how much is still
 * to pay this month. Month and year are one switch instead of two blocks of
 * the same numbers.
 */
export function RecurringOverview({
  summary,
  fallbackCurrency,
}: {
  summary: Summary;
  fallbackCurrency: string;
}) {
  const c = useAppThemeColors(),
    { t } = useTranslation();
  const [unit, setUnit] = useState<Unit>("month");
  const income = unit === "month" ? summary.income : summary.yearlyIncome;
  const expense = unit === "month" ? summary.expense : summary.yearlyExpense;
  const net = unit === "month" ? summary.monthlyNet : summary.yearlyNet;
  const both = income.length > 0 && expense.length > 0;
  // With only one kind of schedule the net would just repeat that total, so
  // the headline shows the total itself and the split tiles are left out.
  const headline = both
    ? {
        label: t("recurring.net"),
        values: net,
        signed: true,
        color: net.every((v) => v.amount >= 0) ? c.success : c.danger,
      }
    : income.length
      ? {
          label: t("recurring.income"),
          values: income,
          signed: false,
          color: c.success,
        }
      : {
          label: t("recurring.expense"),
          values: expense.length
            ? expense
            : [{ amount: 0, currencyCode: fallbackCurrency }],
          signed: false,
          color: c.foreground,
        };
  const hasExpenses = summary.expense.length > 0;
  return (
    <ClerkShellCard
      background={<TopGlow />}
      footer={
        hasExpenses ? (
          <View className="min-h-9 flex-row items-center gap-2.5">
            <Keycap
              icon={summary.dueCount > 0 ? "calendar" : "check"}
              size={28}
              tone={summary.dueCount > 0 ? undefined : c.success}
            />
            {summary.dueCount > 0 ? (
              <>
                <View className="min-w-0 flex-1">
                  <Text variant="captionMedium">{t("recurring.dueMonth")}</Text>
                  <Text
                    style={{ fontSize: 12, lineHeight: 16 }}
                    tone="secondary"
                    variant="caption"
                  >
                    {t("recurring.paymentsLeft", { count: summary.dueCount })}
                  </Text>
                </View>
                <Amounts
                  values={summary.due}
                  color={c.foreground}
                  className="font-manrope-semibold text-[15px] leading-[20px]"
                />
              </>
            ) : (
              <Text className="flex-1" variant="captionMedium">
                {t("recurring.allPaidMonth")}
              </Text>
            )}
          </View>
        ) : undefined
      }
      innerClassName="gap-4 p-4"
      prismatic
    >
      <View className="gap-1">
        <View className="flex-row items-center gap-2">
          <Text
            numberOfLines={1}
            className="flex-1"
            tone="secondary"
            variant="captionMedium"
          >
            {headline.label}
          </Text>
          <UnitToggle value={unit} onChange={setUnit} />
        </View>
        <Amounts
          values={headline.values}
          signed={headline.signed}
          color={headline.color}
          className="font-manrope-bold text-[32px] leading-[39px] tracking-[-1px]"
        />
        <Text tone="secondary" variant="caption" style={{ fontSize: 12.5 }}>
          {t(unit === "month" ? "recurring.perMonth" : "recurring.perYear")}
        </Text>
      </View>
      {both && (
        <View className="flex-row gap-2.5">
          <Tile
            label={t("recurring.income")}
            icon="trending-up"
            color={c.success}
            values={income}
          />
          <Tile
            label={t("recurring.expense")}
            icon="trending-down"
            color={c.danger}
            values={expense}
          />
        </View>
      )}
    </ClerkShellCard>
  );
}
