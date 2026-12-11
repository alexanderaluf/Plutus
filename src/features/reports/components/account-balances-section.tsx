import type { ConsumptionReport } from "@/data/selectors/consumption-report-selectors";
import { HomeSectionHeader } from "@/features/home/components/home-section-header";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { Hairline, Keycap } from "@/shared/ui/clerk/surfaces";
import type { FilledIconName } from "@/shared/ui/filled-icon";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  FigureTile,
  RatioBar,
  ReportCard,
  ReportCardHeader,
  ReportEmptyState,
  ReportPill,
  ShareBar,
  TABULAR,
} from "./report-primitives";

function accountIcon(kind: string): FilledIconName {
  if (/credit|card/i.test(kind)) return "credit-card";
  if (/saving/i.test(kind)) return "piggy-bank";
  return /cash/i.test(kind) ? "cash" : "bank";
}

/**
 * Balances are today's snapshot, not the selected period's, so this section
 * sits last under its own heading instead of among the period cards.
 */
export function AccountBalancesSection({
  holdings,
}: {
  holdings: ConsumptionReport["holdings"];
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { formatCurrency, amountsHidden } = useCurrencyFormat();
  const theme = useAppThemeColors();

  return (
    <View>
      <HomeSectionHeader
        title={t("reports.overview.moneyLocation")}
        count={holdings.reduce((sum, group) => sum + group.accounts.length, 0)}
        subtitle={t("reports.overview.asOfToday")}
        actionLabel={t("navigation.tabs.accounts")}
        onActionPress={() => router.push("/accounts")}
      />
      {holdings.length === 0 ? (
        <ReportEmptyState
          icon="wallet"
          message={t("reports.overview.noAccountsYet")}
        />
      ) : (
        <View className="gap-3">
          {holdings.map((group) => {
            const money = (value: number) =>
              formatCurrency(value, group.currencyCode);
            const isNegative = !amountsHidden && group.net < 0;
            const total = group.positive + group.debt;
            return (
              <ReportCard
                key={group.currencyCode}
                footer={
                  <View>
                    {group.accounts.map((account, index) => {
                      const owes = account.balance < 0;
                      return (
                        <View key={account.id}>
                          {index > 0 ? <Hairline inset={42} /> : null}
                          <View className="flex-row items-center gap-3 py-2.5">
                            <Keycap icon={accountIcon(account.kind)} size={30} />
                            <View className="min-w-0 flex-1 gap-1.5">
                              <Text numberOfLines={1} variant="bodyMedium">
                                {account.name}
                              </Text>
                              <ShareBar
                                share={
                                  total
                                    ? (Math.abs(account.balance) / total) * 100
                                    : 0
                                }
                                color={
                                  owes ? theme.dangerSolid : theme.accentSolid
                                }
                              />
                            </View>
                            <Text
                              adjustsFontSizeToFit
                              className="ms-1 max-w-[42%] shrink-0"
                              minimumFontScale={0.78}
                              numberOfLines={1}
                              selectable={!amountsHidden}
                              style={TABULAR}
                              tone={
                                !amountsHidden && owes ? "danger" : "foreground"
                              }
                              variant="cardTitle"
                            >
                              {!amountsHidden && owes ? "−" : ""}
                              {money(account.balance)}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                }
              >
                <ReportCardHeader
                  icon="wallet"
                  title={t("reports.overview.netBalance")}
                  trailing={<ReportPill label={group.currencyCode} />}
                />
                <View className="gap-2.5">
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.68}
                    numberOfLines={1}
                    selectable={!amountsHidden}
                    className={`font-manrope-bold text-[30px] leading-[37px] tracking-[-0.9px] ${
                      isNegative ? "text-danger" : "text-foreground"
                    }`}
                    style={TABULAR}
                  >
                    {isNegative ? "−" : ""}
                    {money(group.net)}
                  </Text>
                  {amountsHidden ? null : (
                    <RatioBar primary={group.positive} secondary={group.debt} />
                  )}
                </View>
                <View className="flex-row gap-2.5">
                  <FigureTile
                    dotColor={theme.successSolid}
                    label={t("reports.overview.positiveBalances")}
                    value={money(group.positive)}
                  />
                  <FigureTile
                    dotColor={group.debt > 0 ? theme.dangerSolid : theme.muted}
                    label={t("reports.overview.negativeBalances")}
                    value={money(group.debt)}
                    toneClass={
                      !amountsHidden && group.debt > 0
                        ? "text-danger"
                        : "text-foreground"
                    }
                  />
                </View>
              </ReportCard>
            );
          })}
        </View>
      )}
    </View>
  );
}
