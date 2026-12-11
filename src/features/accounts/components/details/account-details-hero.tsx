import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { TABULAR } from "@/features/reports/components/report-primitives";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { ClerkShellCard, RecordTile } from "@/shared/ui/clerk/surfaces";

import type { Account } from "../../types";
import { AccountIcon } from "../account-icon";
import { CardCompanyLogo } from "../card-company-logo";
import { InfoChip } from "./detail-primitives";

/**
 * Who the account is and what it holds right now. One number dominates the
 * page; everything else here is identification.
 */
export function AccountDetailsHero({ account }: { account: Account }) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { amountsHidden, formatCurrency } = useCurrencyFormat();

  const kindLabel = t(`accounts.common.kinds.${account.kind}`);
  const isCredit = account.kind === "credit";
  const tracksCycle =
    isCredit &&
    ((account.creditLimit ?? 0) > 0 || account.billingCycle !== null);

  // A card with a cycle or limit is read by this cycle's spending, like its
  // card face; every other account is read by its balance.
  const label = tracksCycle
    ? t("accounts.cards.spentThisCycle")
    : isCredit && account.balance < 0
      ? t("accounts.cards.currentDebt")
      : account.kind === "savings"
        ? t("accounts.details.currentValue")
        : t("accounts.details.currentBalance");
  const value = tracksCycle ? account.currentSpent : account.balance;
  // "Current debt" already says the card is owed; a minus would say it twice.
  const negative = !tracksCycle && !isCredit && value < 0;
  const sign = negative && !amountsHidden ? "−" : "";

  const meta = (
    isCredit
      ? [account.cardCompany || kindLabel, account.bankName]
      : account.kind === "savings"
        ? [
            account.savingsSummary?.providerName || account.bankName,
            account.savingsSummary?.isDetailed
              ? account.savingsSummary.productLabel
              : kindLabel,
          ]
        : [account.bankName, kindLabel]
  )
    .filter(Boolean)
    .join(" · ");

  const lastDigits = isCredit
    ? account.lastFour
    : account.accountNumber.slice(-4);

  return (
    <ClerkShellCard
      background={<TopGlow color={account.color} intensity={theme.isDark ? 0.9 : 0.7} />}
      footer={
        <View className="flex-row flex-wrap items-center gap-1.5">
          {lastDigits ? (
            <InfoChip
              icon={isCredit ? "credit-card" : "bank"}
              label={`•• ${lastDigits}`}
            />
          ) : null}
          <InfoChip label={account.currencyCode} />
          {account.ownerName ? (
            <InfoChip icon="account" label={account.ownerName} />
          ) : null}
          {account.isDefault ? (
            <InfoChip
              icon="check"
              label={t("accounts.common.badges.default")}
              color={theme.accent}
            />
          ) : null}
          {account.isExcluded ? (
            <InfoChip
              icon="eye-off"
              label={t("accounts.common.badges.excludedFromTotals")}
            />
          ) : null}
        </View>
      }
      innerClassName="gap-5 p-4"
    >
      <View
        className="flex-row items-center gap-3"
        collapsable={false}
        style={{ opacity: account.isExcluded ? 0.6 : 1 }}
      >
        <RecordTile color={account.color} size={46}>
          <AccountIcon
            color={account.color}
            name={account.icon}
            pathData={account.iconPath}
            size={22}
          />
        </RecordTile>
        <View className="min-w-0 flex-1">
          <Text accessibilityRole="header" numberOfLines={2} variant="heading">
            {account.name}
          </Text>
          {meta ? (
            <Text numberOfLines={1} tone="secondary" variant="caption">
              {meta}
            </Text>
          ) : null}
        </View>
        {isCredit && account.cardCompany ? (
          <CardCompanyLogo
            company={account.cardCompany}
            height={32}
            width={50}
          />
        ) : null}
      </View>

      <View className="gap-0.5">
        <Text tone="secondary" variant="captionMedium">
          {label}
        </Text>
        <Text
          accessibilityLabel={`${label}: ${sign}${formatCurrency(value, account.currencyCode)}`}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          numberOfLines={1}
          selectable={!amountsHidden}
          className="font-manrope-bold text-[36px] leading-[43px] tracking-[-1.2px]"
          style={{
            ...TABULAR,
            color: sign ? theme.danger : theme.foreground,
          }}
        >
          {sign}
          {formatCurrency(value, account.currencyCode)}
        </Text>
      </View>
    </ClerkShellCard>
  );
}
