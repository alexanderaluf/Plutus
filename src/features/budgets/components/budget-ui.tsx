import { useAppDate } from "@/shared/lib/use-app-date";
import type { Budget } from "@/data/selectors/budget-selectors";
import { useAppLocalization } from "@/localization/localization-provider";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { CheckRing, MetricBar, StatusBadge } from "@/shared/ui/clerk/controls";
import {
  ClerkCard,
  ClerkShellCard,
  InsetTile,
  Keycap,
  RecordTile,
} from "@/shared/ui/clerk/surfaces";
import { RecordIcon } from "@/shared/ui/record-icon";
import { useRouter } from "expo-router";
import { Switch as HeroSwitch } from "heroui-native";
import { Button } from "@/shared/ui/clerk/button";
import type { PropsWithChildren, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
    Pressable,
    TextInput,
    View,
    type TextInputProps,
} from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";

export { BudgetSheet } from "./budget-sheet";

export function useBudgetLabels() {
  const { t } = useTranslation();
  return {
    types: [
      t("budgets.common.types.expense"),
      t("budgets.common.types.income"),
      t("budgets.common.types.transfer"),
    ] as const,
    tracked: [
      t("budgets.common.tracked.spent"),
      t("budgets.common.tracked.earned"),
      t("budgets.common.tracked.transferred"),
    ] as const,
    modes: {
      Automatic: t("budgets.common.modes.automatic"),
      Manual: t("budgets.common.modes.manual"),
    },
    scopes: {
      Category: t("budgets.common.scopes.category"),
      Overall: t("budgets.common.scopes.overall"),
    },
    periods: {
      Daily: t("budgets.common.periods.daily"),
      Weekly: t("budgets.common.periods.weekly"),
      Monthly: t("budgets.common.periods.monthly"),
      Yearly: t("budgets.common.periods.yearly"),
      Custom: t("budgets.common.periods.custom"),
    },
  };
}
export function BudgetHeader({
  title,
  children,
  disabled = false,
  horizontalPadding = 12,
}: PropsWithChildren<{
  title: string;
  disabled?: boolean;
  horizontalPadding?: number;
}>) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <View
      className="flex-row items-center gap-2 py-2"
      style={{ paddingHorizontal: horizontalPadding }}
    >
      <Button
        variant="ghost"
        isIconOnly
        isDisabled={disabled}
        accessibilityLabel={t("budgets.common.back")}
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/")
        }
      >
        <FilledIcon name="arrow-left" size={19} />
      </Button>
      <Text
        accessibilityRole="header"
        className="flex-1 ps-1"
        numberOfLines={1}
        style={{ fontSize: 21, lineHeight: 27 }}
        variant="title"
      >
        {title}
      </Text>
      {children}
    </View>
  );
}
export function BudgetPanel({ children }: PropsWithChildren) {
  return (
    <ClerkCard className="gap-4 p-4">{children}</ClerkCard>
  );
}
export function BudgetField(props: TextInputProps) {
  const c = useAppThemeColors();
  const { direction } = useAppLocalization();
  return (
    <TextInput
      placeholderTextColor={c.fieldPlaceholder}
      {...props}
      style={[
        {
          minHeight: 48,
          borderRadius: 10,
          paddingHorizontal: 14,
          paddingVertical: 10,
          backgroundColor: c.fieldBackground,
          color: c.foreground,
          fontFamily: "Geist_400Regular",
          fontSize: 15.5,
          borderWidth: 1,
          borderColor: c.fieldBorder,
          direction,
          textAlign: "auto",
          writingDirection: direction,
        },
        props.style,
      ]}
    />
  );
}
export function BudgetOption({
  title,
  description,
  selected,
  onPress,
  icon,
  children,
}: {
  title: string;
  description?: string;
  selected?: boolean;
  onPress: () => void;
  icon?: FilledIconName;
  children?: ReactNode;
}) {
  const c = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: pressed ? 0.7 : 1,
        borderWidth: 1,
        borderColor: selected ? c.accentSolid : c.border,
        backgroundColor: selected
          ? colorWithAlpha(c.accentSolid, c.isDark ? 0.14 : 0.06)
          : c.surface,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      })}
    >
      {icon && <Keycap icon={icon} size={34} />}
      {children}
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium">{title}</Text>
        {description ? (
          <Text className="mt-0.5" tone="secondary" variant="caption">
            {description}
          </Text>
        ) : null}
      </View>
      {selected !== undefined && <CheckRing checked={selected} />}
    </Pressable>
  );
}
export function BudgetToggle({
  title,
  description,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      className="flex-row items-center gap-3"
    >
      <View className="flex-1">
        <Text variant="bodyMedium">
          {title}
        </Text>
        <Text className="mt-0.5" tone="secondary" variant="caption">
          {description}
        </Text>
      </View>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <HeroSwitch
          isSelected={value}
          isDisabled={disabled}
        />
      </View>
    </Pressable>
  );
}
export function BudgetBadge({
  budget,
}: {
  budget: { icon: string; iconPath: string | null; color: string };
}) {
  return (
    <RecordTile color={budget.color} size={44}>
      <RecordIcon
        name={budget.icon}
        pathData={budget.iconPath}
        color={budget.color}
        size={21}
      />
    </RecordTile>
  );
}
export function BudgetProgress({
  percent,
  color,
}: {
  percent: number;
  color: string;
}) {
  return <MetricBar color={color} value={percent / 100} />;
}
export function BudgetSummary({
  budget,
  compact = false,
}: {
  budget: Budget;
  compact?: boolean;
}) {
  const { formatCurrency } = useCurrencyFormat();
  const { t } = useTranslation();
  const c = useAppThemeColors();
  const labels = useBudgetLabels();
  const b = budget;
  const money = (v: number) =>
    `${v < 0 ? "−" : ""}${formatCurrency(v, b.currencyCode)}`;
  const over = b.remaining < 0;
  const status =
    b.transactionType === 1
      ? b.percent >= 100
        ? t("budgets.summary.goalReached")
        : t("budgets.summary.inProgress")
      : over
        ? t("budgets.summary.overBudget")
        : t("budgets.summary.withinBudget");
  const bad = b.transactionType === 0 && over;
  return (
    <ClerkShellCard
      background={compact ? undefined : <TopGlow color={b.color} />}
      footer={
        compact ? undefined : (
          <View className="gap-1 py-0.5">
            <Text
              style={{ fontSize: 12.5, lineHeight: 18 }}
              tone="secondary"
              variant="captionMedium"
            >
              {!b.active
                ? t("budgets.summary.outsideRange")
                : b.transactionType === 1
                  ? t("budgets.summary.dailyIncome", {
                      amount: money(b.dailyAllowance),
                      count: b.daysLeft,
                    })
                  : t("budgets.summary.dailyExpense", {
                      action:
                        b.transactionType === 2
                          ? t("budgets.summary.transfer")
                          : t("budgets.summary.spend"),
                      amount: money(b.dailyAllowance),
                      count: b.daysLeft,
                    })}
            </Text>
            {b.rollover > 0 && (
              <Text style={{ fontSize: 12.5 }} tone="secondary" variant="caption">
                {t("budgets.summary.rollover", { amount: money(b.rollover) })}
              </Text>
            )}
          </View>
        )
      }
      innerClassName="gap-4 p-4"
    >
      <View className="flex-row items-center gap-3">
        <BudgetBadge budget={b} />
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} variant="heading">
            {b.name}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontSize: 12.5 }}
            tone="secondary"
            variant="caption"
          >
            {labels.periods[b.period]} · {labels.scopes[b.budgetType]} ·{" "}
            {labels.modes[b.budgetMode]}
          </Text>
        </View>
        <StatusBadge
          label={compact ? `${Math.round(b.percent)}%` : status}
          tone={bad ? "danger" : "success"}
        />
      </View>
      {!compact && (
        <View className="gap-0.5">
          <Text tone="secondary" variant="caption" style={{ fontSize: 12.5 }}>
            {over
              ? t("budgets.summary.aboveTarget")
              : t("budgets.summary.remaining")}
          </Text>
          <View className="flex-row items-end justify-between gap-3">
            <Text
              adjustsFontSizeToFit
              className="min-w-0 flex-1"
              minimumFontScale={0.65}
              numberOfLines={1}
              style={{ fontSize: 30, lineHeight: 37 }}
              tone={bad ? "danger" : "foreground"}
              variant="stat"
            >
              {money(Math.abs(b.remaining))}
            </Text>
            <Text className="pb-1.5" tone="secondary" variant="mono">
              {Math.round(b.percent)}%
            </Text>
          </View>
        </View>
      )}
      <BudgetProgress percent={b.percent} color={bad ? c.dangerSolid : b.color} />
      <View className="flex-row gap-2.5">
        {[
          [labels.tracked[b.transactionType], money(b.tracked)],
          [
            b.transactionType === 1
              ? t("budgets.summary.goal")
              : t("budgets.summary.budget"),
            money(b.limit),
          ],
        ].map(([label, value]) => (
          <InsetTile key={label}>
            <Text
              numberOfLines={1}
              style={{ fontSize: 12, lineHeight: 16 }}
              tone="secondary"
              variant="captionMedium"
            >
              {label}
            </Text>
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              numberOfLines={1}
              style={{ fontVariant: ["tabular-nums"] }}
              variant="cardTitle"
            >
              {value}
            </Text>
          </InsetTile>
        ))}
      </View>
    </ClerkShellCard>
  );
}
export function BudgetRing({
  percent,
  color,
}: {
  percent: number;
  color: string;
}) {
  const c = useAppThemeColors();
  const { t } = useTranslation();
  const length = 2 * Math.PI * 52;
  return (
    <View
      style={{
        width: 124,
        height: 124,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg width={124} height={124} style={{ position: "absolute" }}>
        <Circle
          cx={62}
          cy={62}
          r={52}
          stroke={c.isDark ? "#141418" : "#eeeef2"}
          strokeWidth={12}
          fill="none"
        />
        <Circle
          cx={62}
          cy={62}
          r={52}
          stroke={color}
          strokeLinecap="round"
          strokeWidth={12}
          fill="none"
          strokeDasharray={`${(length * Math.min(100, percent)) / 100} ${length}`}
          rotation={-90}
          origin="62,62"
        />
      </Svg>
      <Text variant="stat">{Math.round(percent)}%</Text>
      <Text style={{ fontSize: 12 }} tone="secondary" variant="caption">
        {t("budgets.summary.tracked")}
      </Text>
    </View>
  );
}
export function BudgetChart({ budget: b }: { budget: Budget }) {
  const { amountsHidden, formatCurrency } = useCurrencyFormat();
  const { formatDayMonth } = useAppDate();
  const c = useAppThemeColors();
  const { t, i18n } = useTranslation();
  const labels = useBudgetLabels();
  const max = Math.max(b.limit, b.tracked, 1) * 1.2;
  const x = (time: number) =>
    48 +
    ((time - b.range.start.getTime()) /
      (b.range.end.getTime() - b.range.start.getTime())) *
      270;
  const y = (amount: number) => 196 - (amount / max) * 158;
  return (
    <BudgetPanel>
      <View className="flex-row items-center gap-3">
        <Keycap icon="query-stats" />
        <Text className="flex-1" variant="cardTitle">
          {t("budgets.summary.progress")}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={t("budgets.summary.chartAccessibility", {
          tracked: labels.tracked[b.transactionType].toLocaleLowerCase(
            i18n.resolvedLanguage,
          ),
          amount: formatCurrency(b.tracked, b.currencyCode),
          target: formatCurrency(b.limit, b.currencyCode),
        })}
      >
        <Svg width="100%" height={240} viewBox="0 0 340 240">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <ViewlessGrid
              key={f}
              y={y(max * f)}
              label={
                amountsHidden
                  ? "••"
                  : new Intl.NumberFormat(undefined, {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(max * f)
              }
              color={c.muted}
              border={c.border}
            />
          ))}
          <Line
            x1={48}
            y1={y(b.limit)}
            x2={318}
            y2={y(b.limit)}
            stroke={c.dangerSolid}
            strokeDasharray="6 4"
          />
          <SvgText
            x={316}
            y={y(b.limit) - 7}
            textAnchor="end"
            fill={c.dangerSolid}
            fontFamily="GeistMono_400Regular"
            fontSize={9.5}
          >
            {t("budgets.summary.target")}
          </SvgText>
          <Line
            x1={48}
            y1={196}
            x2={318}
            y2={y(b.limit)}
            stroke={c.muted}
            strokeDasharray="6 4"
          />
          <Polyline
            points={b.points
              .map((p) => `${x(p.timestamp)},${y(p.amount)}`)
              .join(" ")}
            fill="none"
            stroke={b.color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.5}
          />
          {[0, 0.5, 1].map((f) => (
            <SvgText
              key={f}
              x={48 + 270 * f}
              y={222}
              fill={c.muted}
              fontFamily="GeistMono_400Regular"
            fontSize={9.5}
              textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"}
            >
              {formatDayMonth(
                new Date(
                  b.range.start.getTime() +
                    (b.range.end.getTime() - b.range.start.getTime() - 1) * f,
                ),
              )}
            </SvgText>
          ))}
        </Svg>
      </View>
      <Text
        style={{ fontSize: 12 }}
        tone="secondary"
        variant="captionMedium"
      >
        <Text style={{ color: b.color }}>
          ━ {labels.types[b.transactionType]}
        </Text>{" "}
        ┄ {t("budgets.summary.idealPace")}{" "}
        <Text style={{ color: c.dangerSolid }}>
          ┄ {t("budgets.summary.target")}
        </Text>
      </Text>
    </BudgetPanel>
  );
}
function ViewlessGrid({
  y,
  label,
  color,
  border,
}: {
  y: number;
  label: string;
  color: string;
  border: string;
}) {
  return (
    <>
      <Line x1={48} x2={318} y1={y} y2={y} stroke={border} strokeDasharray="2 4" />
      <SvgText x={40} y={y + 4} textAnchor="end" fill={color} fontFamily="GeistMono_400Regular"
            fontSize={9.5}>
        {label}
      </SvgText>
    </>
  );
}
