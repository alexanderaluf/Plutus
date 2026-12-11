import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useAppDate } from "@/shared/lib/use-app-date";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { MetricBar, StatusBadge } from "@/shared/ui/clerk/controls";
import {
  ClerkShellCard,
  CodePill,
  Hairline,
  RecordTile,
  TrayCard,
} from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";

import type { Account } from "../types";
import { AccountIcon } from "./account-icon";
import { CardCompanyLogo } from "./card-company-logo";

const TABULAR = { fontVariant: ["tabular-nums" as const] };

type AccountPress = (account: Account) => void;

/** A Clerk tray titled with the group, framing one table of accounts. */
export function AccountLedgerCard({
  title,
  accounts,
  onAccountPress,
}: {
  title: string;
  accounts: Account[];
  onAccountPress: AccountPress;
}) {
  return (
    <TrayCard title={title} trailing={<CodePill>{accounts.length}</CodePill>}>
      {accounts.map((account, index) => (
        <View key={account.id}>
          {index > 0 ? <Hairline inset={66} /> : null}
          <LedgerRow
            account={account}
            onPress={() => onAccountPress(account)}
          />
        </View>
      ))}
    </TrayCard>
  );
}

/** One credit or savings account in its own double frame. */
export function AccountFeatureCard({
  account,
  onPress,
}: {
  account: Account;
  onPress: () => void;
}) {
  return account.kind === "savings" ? (
    <SavingsCard account={account} onPress={onPress} />
  ) : (
    <CreditCard account={account} onPress={onPress} />
  );
}

/** Opens the account. Excluded accounts are dimmed. */
function AccountPressable({
  account,
  onPress,
  children,
}: {
  account: Account;
  onPress: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("accounts.list.viewDetails", {
        name: account.name,
      })}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? theme.surfaceSecondary : "transparent",
        opacity: account.isExcluded ? 0.62 : 1,
      })}
    >
      {children}
    </Pressable>
  );
}

function AccountBadges({ account }: { account: Account }) {
  const { t } = useTranslation();
  if (!account.isDefault && !account.isExcluded) return null;
  return (
    <View className="shrink-0 flex-row items-center gap-1.5">
      {account.isDefault ? (
        <StatusBadge label={t("accounts.common.badges.default")} tone="accent" />
      ) : null}
      {account.isExcluded ? (
        <FilledIcon name="eye-off" size={14} tone="muted" />
      ) : null}
    </View>
  );
}

function useAccountAmount() {
  const { amountsHidden, formatCurrency } = useCurrencyFormat();
  return (amount: number, currencyCode: string) => {
    const negative = !amountsHidden && amount < 0;
    return {
      negative,
      text: `${negative ? "−" : ""}${formatCurrency(amount, currencyCode)}`,
    };
  };
}

function LedgerRow({
  account,
  onPress,
}: {
  account: Account;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const amountOf = useAccountAmount();
  const balance = amountOf(account.balance, account.currencyCode);
  const institution =
    account.bankName ||
    (account.institution && account.institution !== t("common.localAccount")
      ? account.institution
      : "");
  const details = [
    t(`accounts.common.kinds.${account.kind}`),
    institution !== account.name ? institution : "",
    account.accountNumber ? `•• ${account.accountNumber.slice(-4)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <AccountPressable account={account} onPress={onPress}>
      <View className="flex-row items-center gap-3 px-3.5 py-3">
        <RecordTile
          color={account.color}
          dashed={account.kind === "checking"}
        >
          <AccountIcon
            color={account.color}
            name={account.icon}
            pathData={account.iconPath}
            size={19}
          />
        </RecordTile>
        <View className="min-w-0 flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text
              className="min-w-0 flex-1"
              numberOfLines={1}
              variant="cardTitle"
            >
              {account.name}
            </Text>
            <Text
              adjustsFontSizeToFit
              className="max-w-[56%] shrink-0"
              minimumFontScale={0.75}
              numberOfLines={1}
              style={TABULAR}
              tone={balance.negative ? "danger" : "foreground"}
              variant="cardTitle"
            >
              {balance.text}
            </Text>
          </View>
          <View className="min-h-5 flex-row items-center gap-2">
            <Text
              className="min-w-0 flex-1"
              numberOfLines={1}
              style={{ fontSize: 12.5, lineHeight: 17 }}
              tone="secondary"
              variant="caption"
            >
              {details}
            </Text>
            <AccountBadges account={account} />
          </View>
        </View>
      </View>
    </AccountPressable>
  );
}

/** Left and right facts under a card, in its tray. */
function CardFacts({ left, right }: { left?: string; right?: string }) {
  return (
    <View className="min-h-6 flex-row items-center gap-3">
      <Text
        className="min-w-0 flex-1"
        numberOfLines={1}
        style={[TABULAR, { fontSize: 12.5 }]}
        tone="secondary"
        variant="captionMedium"
      >
        {left}
      </Text>
      {right ? (
        <Text
          className="max-w-[55%] shrink-0"
          numberOfLines={1}
          style={[TABULAR, { fontSize: 12.5 }]}
          tone="secondary"
          variant="captionMedium"
        >
          {right}
        </Text>
      ) : null}
      <FilledIcon name="chevron-right" size={14} tone="muted" />
    </View>
  );
}

function CardHead({
  account,
  subtitle,
  trailing,
}: {
  account: Account;
  subtitle: string;
  trailing?: ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-3">
      <RecordTile color={account.color}>
        <AccountIcon
          color={account.color}
          name={account.icon}
          pathData={account.iconPath}
          size={19}
        />
      </RecordTile>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} variant="cardTitle">
          {account.name}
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
      {trailing}
    </View>
  );
}

function CardAmount({
  caption,
  amount,
  negative,
  trailing,
}: {
  caption: string;
  amount: string;
  negative: boolean;
  trailing?: ReactNode;
}) {
  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          numberOfLines={1}
          style={{ fontSize: 12.5, lineHeight: 16 }}
          tone="secondary"
          variant="caption"
        >
          {caption}
        </Text>
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          numberOfLines={1}
          tone={negative ? "danger" : "foreground"}
          variant="stat"
        >
          {amount}
        </Text>
      </View>
      <View className="shrink-0 pb-1">{trailing}</View>
    </View>
  );
}

function CreditCard({
  account,
  onPress,
}: {
  account: Account;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const theme = useAppThemeColors();
  const { formatCurrency } = useCurrencyFormat();
  const { formatDayMonth } = useAppDate();
  const amountOf = useAccountAmount();

  const hasLimit = (account.creditLimit ?? 0) > 0;
  const tracksCycle = hasLimit || !!account.billingCycle;
  const primary = amountOf(
    tracksCycle ? account.currentSpent : account.balance,
    account.currencyCode,
  );
  const caption = tracksCycle
    ? t("accounts.cards.spentThisCycle")
    : account.balance < 0
      ? t("accounts.cards.currentDebt")
      : t("accounts.cards.currentBalance");
  const subtitle = [
    account.lastFour ? `•• ${account.lastFour}` : "",
    account.linkedBankAccountName ||
      account.cardCompany ||
      t("accounts.cards.creditCard"),
  ]
    .filter(Boolean)
    .join(" · ");
  const available = hasLimit
    ? t("accounts.list.availableAmount", {
        amount: formatCurrency(
          Math.max(0, account.availableCredit ?? 0),
          account.currencyCode,
        ),
      })
    : account.cardCompany || t("accounts.cards.creditCard");
  const payment = account.billingCycle
    ? t("accounts.list.paysOn", {
        date: formatDayMonth(account.billingCycle.nextPaymentDate),
      })
    : undefined;
  const percent = `${account.creditUtilization.toLocaleString(i18n.resolvedLanguage)}%`;

  return (
    <ClerkShellCard
      footer={<CardFacts left={available} right={payment} />}
      innerClassName=""
    >
      <AccountPressable account={account} onPress={onPress}>
        <View className="gap-3.5 p-3.5">
          <CardHead
            account={account}
            subtitle={subtitle}
            trailing={
              <CardCompanyLogo
                company={account.cardCompany}
                height={30}
                width={46}
              />
            }
          />
          <CardAmount
            amount={primary.text}
            caption={caption}
            negative={primary.negative}
            trailing={
              account.isOverdraft ? (
                <StatusBadge
                  label={t("accounts.cards.overdraft", {
                    amount: formatCurrency(
                      account.overdraftAmount,
                      account.currencyCode,
                    ),
                  })}
                  tone="danger"
                />
              ) : hasLimit ? (
                <StatusBadge color={theme.foreground} dot={false} label={percent} />
              ) : (
                <AccountBadges account={account} />
              )
            }
          />
          {hasLimit ? (
            <MetricBar
              color={account.isOverdraft ? theme.dangerSolid : account.color}
              value={account.isOverdraft ? 1 : account.creditUtilization / 100}
            />
          ) : null}
          {account.isDefault && (hasLimit || account.isOverdraft) ? (
            <AccountBadges account={account} />
          ) : null}
        </View>
      </AccountPressable>
    </ClerkShellCard>
  );
}

function SavingsCard({
  account,
  onPress,
}: {
  account: Account;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { formatSignedCurrency } = useCurrencyFormat();
  const amountOf = useAccountAmount();
  const balance = amountOf(account.balance, account.currencyCode);

  const summary = account.savingsSummary;
  const isDetailed = summary?.isDetailed === true;
  const rate = summary?.expectedAnnualReturnRate ?? 0;
  const earnings = summary?.earnings ?? 0;
  const principal = summary?.principal ?? Math.max(account.balance, 0);
  const total = Math.max(principal, 0) + Math.max(earnings, 0);
  const principalShare = total > 0 ? Math.max(principal, 0) / total : 1;
  const hasEarnings = isDetailed && earnings !== 0;

  const provider =
    summary?.providerName ||
    (account.institution && account.institution !== t("common.localAccount")
      ? account.institution
      : "");
  const product = summary?.productLabel ?? "";
  const subtitle =
    provider || product || t("accounts.common.kinds.savings");

  return (
    <ClerkShellCard
      footer={
        <CardFacts
          left={
            product && product !== subtitle
              ? product
              : t("accounts.common.kinds.savings")
          }
          right={
            hasEarnings
              ? formatSignedCurrency(earnings, account.currencyCode)
              : undefined
          }
        />
      }
      innerClassName=""
    >
      <AccountPressable account={account} onPress={onPress}>
        <View className="gap-3.5 p-3.5">
          <CardHead
            account={account}
            subtitle={subtitle}
            trailing={<AccountBadges account={account} />}
          />
          <CardAmount
            amount={balance.text}
            caption={
              isDetailed
                ? t("accounts.cards.currentSavingsValue")
                : t("accounts.cards.currentSavingsBalance")
            }
            negative={balance.negative}
            trailing={
              rate ? (
                <StatusBadge
                  label={t("accounts.list.perYear", { rate })}
                  tone="success"
                />
              ) : undefined
            }
          />
          {isDetailed && total > 0 ? (
            <View
              accessible={false}
              className="h-2 flex-row gap-1 overflow-hidden rounded-full"
              style={{
                backgroundColor: theme.isDark ? "#141418" : "#eeeef2",
              }}
            >
              <View
                className="h-full rounded-full"
                style={{
                  backgroundColor: account.color,
                  flex: Math.max(principalShare, 0.04),
                }}
              />
              {earnings > 0 ? (
                <View
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: theme.successSolid,
                    flex: Math.max(1 - principalShare, 0.04),
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      </AccountPressable>
    </ClerkShellCard>
  );
}
