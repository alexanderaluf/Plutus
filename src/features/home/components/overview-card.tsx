import { useRouter, type Href } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import type {
  HomeMoney,
  HomeOverview,
} from "@/data/selectors/document-selectors";
import { useAppDate } from "@/shared/lib/use-app-date";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { IconKey, SplitBar, StatusBadge } from "@/shared/ui/clerk/controls";
import {
  ClerkShellCard,
  CodePill,
  InsetTile,
  Keycap,
} from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

export type OverviewStatTone = "foreground" | "success" | "danger";

export type OverviewCardModel = {
  id: string;
  title: string;
  tab: string;
  context: string;
  icon: FilledIconName;
  value: HomeMoney;
  valueTone?: OverviewStatTone;
  footer: string;
  footerMeta?: string;
  alert?: string;
  href: Href;
  action: string;
  ratio?: {
    primary: number;
    secondary: number;
  };
  stats: {
    label: string;
    value: HomeMoney;
    tone?: string;
    dotTone?: "success" | "danger" | "accent";
  }[];
};

export function useOverviewCards(
  overview: HomeOverview,
  now: Date,
  visible: boolean,
): OverviewCardModel[] {
  const { formatCurrency } = useCurrencyFormat();
  const { formatDayMonth } = useAppDate();
  const { t, i18n } = useTranslation();

  const dailyAverageAvailable =
    visible && !overview.dailyExpense.unconverted.length;
  const transactionSummary = t("home.budgets.transactions", {
    count: overview.transactionCount,
  });

  return [
    {
      id: "balance",
      title: t("home.overview.balance"),
      tab: t("home.overview.balanceTab"),
      context: overview.currencyCode,
      icon: "wallet",
      value: overview.balance,
      valueTone: overview.balance.amount < 0 ? "danger" : "foreground",
      footer: t("home.overview.includedAccounts", {
        count: overview.accountCount,
      }),
      href: "/accounts",
      action: t("home.overview.accounts"),
      ratio: {
        primary: overview.assets.amount,
        secondary: overview.debt.amount,
      },
      stats: [
        {
          label: t("home.overview.positiveBalances"),
          value: overview.assets,
          dotTone: "success",
        },
        {
          label: t("home.overview.negativeBalances"),
          value: overview.debt,
          tone: overview.debt.amount > 0 ? "text-danger" : "text-foreground",
          dotTone: "danger",
        },
      ],
    },
    {
      id: "cashflow",
      title: t("home.overview.cashflow"),
      tab: t("home.overview.flowTab"),
      context: now.toLocaleDateString(i18n.resolvedLanguage, {
        month: "short",
      }),
      icon: "swap-horizontal",
      value: overview.net,
      valueTone: overview.net.amount < 0 ? "danger" : "foreground",
      footer: dailyAverageAvailable
        ? t("home.overview.dailyAverage", {
            amount: formatCurrency(
              overview.dailyExpense.amount,
              overview.currencyCode,
            ),
          })
        : transactionSummary,
      footerMeta: dailyAverageAvailable ? transactionSummary : undefined,
      href: "/search",
      action: t("home.overview.activity"),
      ratio: {
        primary: overview.income.amount,
        secondary: overview.expense.amount,
      },
      stats: [
        {
          label: t("home.overview.income"),
          value: overview.income,
          tone: "text-success",
          dotTone: "success",
        },
        {
          label: t("home.overview.expenses"),
          value: overview.expense,
          tone: "text-danger",
          dotTone: "danger",
        },
      ],
    },
    {
      id: "upcoming",
      title: t("home.overview.upcoming"),
      tab: t("home.overview.upcomingTab"),
      context: t("home.overview.days30"),
      icon: "clock",
      value: overview.upcomingExpense,
      footer: overview.next
        ? `${overview.next.name} · ${formatDayMonth(overview.next.date)}`
        : t("home.overview.nothingScheduled"),
      footerMeta:
        overview.upcomingCount > 0
          ? t("recurring.count", { count: overview.upcomingCount })
          : undefined,
      alert: overview.overdueCount
        ? t("home.overview.overdueShort", { count: overview.overdueCount })
        : undefined,
      href: "/recurring",
      action: t("home.overview.recurring"),
      ratio: {
        primary: overview.upcomingIncome.amount,
        secondary: overview.upcomingExpense.amount,
      },
      stats: [
        {
          label: t("home.overview.expectedIncome"),
          value: overview.upcomingIncome,
          tone: "text-success",
          dotTone: "success",
        },
        {
          label: t("home.overview.scheduledNet"),
          value: overview.upcomingNet,
          tone:
            overview.upcomingNet.amount < 0 ? "text-danger" : "text-foreground",
          dotTone: "accent",
        },
      ],
    },
  ];
}

function Money({
  value,
  visible,
  large,
  tone = "text-foreground",
}: {
  value: HomeMoney;
  visible: boolean;
  large?: boolean;
  tone?: string;
}) {
  const { formatCurrency, formatSignedCurrency } = useCurrencyFormat();
  const formatted = visible
    ? `${value.rateDate || value.unconverted.length ? "≈ " : ""}${
        value.amount < 0
          ? formatSignedCurrency(value.amount, value.currencyCode)
          : formatCurrency(value.amount, value.currencyCode)
      }`
    : "••••••";

  return (
    <View className="gap-1.5">
      <Text
        adjustsFontSizeToFit
        minimumFontScale={large ? 0.68 : 0.72}
        numberOfLines={1}
        selectable={visible}
        className={
          large
            ? `font-manrope-bold text-[34px] leading-[40px] tracking-[-1.1px] ${tone}`
            : `font-manrope-semibold text-[17px] leading-[22px] tracking-[-0.3px] ${tone}`
        }
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {formatted}
      </Text>
      {visible && value.unconverted.length > 0 ? (
        <View className="flex-row flex-wrap gap-1.5">
          {value.unconverted.map((item) => (
            <CodePill key={item.currencyCode}>
              {`${formatSignedCurrency(item.amount, item.currencyCode)} ${item.currencyCode}`}
            </CodePill>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function OverviewCard({
  card,
  visible,
}: {
  card: OverviewCardModel;
  visible: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const glow =
    card.id === "upcoming"
      ? theme.warningSolid
      : card.id === "cashflow"
        ? theme.successSolid
        : undefined;
  const values = [card.value, ...card.stats.map((stat) => stat.value)];
  const partial = values.some((value) => value.unconverted.length > 0);
  const rateDate = values
    .map((value) => value.rateDate)
    .filter((date): date is string => !!date)
    .sort()[0];
  const heroTone =
    card.valueTone === "danger" ? "text-danger" : "text-foreground";
  const showRatio =
    visible &&
    card.ratio &&
    card.ratio.primary + card.ratio.secondary > 0;

  return (
    <ClerkShellCard
      background={<TopGlow color={glow} />}
      footer={
        <View className="gap-1.5">
          <Pressable
            onPress={() => router.push(card.href)}
            accessibilityRole="button"
            accessibilityLabel={[
              card.footer,
              card.footerMeta,
              card.alert,
              card.action,
            ]
              .filter(Boolean)
              .join(". ")}
            className="min-h-10 flex-row items-center justify-between gap-3"
            style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
          >
            <View className="min-w-0 flex-1 gap-0.5">
              <Text
                numberOfLines={1}
                className="font-manrope-medium text-[12.5px] leading-[17px] text-foreground-secondary"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {card.footer}
              </Text>
              {card.footerMeta ? (
                <Text
                  numberOfLines={1}
                  className="font-sans text-[11.5px] leading-[15px] text-foreground-secondary"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {card.footerMeta}
                </Text>
              ) : null}
            </View>
            {card.alert ? (
              <StatusBadge label={card.alert} tone="danger" />
            ) : null}
            <View className="shrink-0 flex-row items-center gap-1">
              <Text className="font-manrope-medium text-[12.5px] leading-[17px] text-foreground">
                {card.action}
              </Text>
              <FilledIcon name="chevron-right" size={14} tone="muted" />
            </View>
          </Pressable>
          {partial || rateDate ? (
            <Text className="pb-0.5 font-sans text-[11.5px] leading-[15px] text-foreground-secondary">
              {partial
                ? t("home.overview.missingRates")
                : t("home.overview.savedRates", { date: rateDate! })}
            </Text>
          ) : null}
        </View>
      }
      innerClassName="justify-between gap-4 p-4"
      prismatic
      style={{ flexGrow: 1 }}
    >
      <View className="flex-row items-center gap-3">
        <Keycap icon={card.icon} />
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1"
          variant="cardTitle"
        >
          {card.title}
        </Text>
        <CodePill>{card.context}</CodePill>
      </View>

      <View className="gap-3">
        <Money value={card.value} visible={visible} large tone={heroTone} />
        {showRatio && card.ratio ? (
          <SplitBar
            primary={card.ratio.primary}
            secondary={card.ratio.secondary}
          />
        ) : null}
      </View>

      <View className="flex-row gap-2.5">
        {card.stats.map((stat) => {
          const dotColor =
            stat.dotTone === "success"
              ? theme.successSolid
              : stat.dotTone === "danger"
                ? theme.dangerSolid
                : theme.accentSolid;
          return (
            <InsetTile key={stat.label} className="gap-1 px-3 py-2.5">
              <View className="flex-row items-center gap-1.5">
                <View
                  style={{
                    backgroundColor: dotColor,
                    borderRadius: 999,
                    height: 6,
                    width: 6,
                  }}
                />
                <Text
                  numberOfLines={1}
                  className="min-w-0 flex-1 font-manrope-medium text-[12px] leading-[16px] text-foreground-secondary"
                >
                  {stat.label}
                </Text>
              </View>
              <Money value={stat.value} visible={visible} tone={stat.tone} />
            </InsetTile>
          );
        })}
      </View>
    </ClerkShellCard>
  );
}

export function OverviewPrivacyButton({
  visible,
  onPress,
}: {
  visible: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <IconKey
      accessibilityLabel={t(
        visible ? "home.overview.hideAmounts" : "home.overview.showAmounts",
      )}
      icon={visible ? "eye" : "eye-off"}
      iconSize={17}
      onPress={onPress}
      size={36}
    />
  );
}
