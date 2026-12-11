import { useTranslation } from "react-i18next";
import { View } from "react-native";

import type { AccountActivityTotal } from "@/data/selectors/document-selectors";
import {
  FigureTile,
  RatioBar,
  TABULAR,
} from "@/features/reports/components/report-primitives";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { listOrderSignature } from "@/shared/lib/list-order";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { ClerkShellCard, CodePill } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";

export type SpendingComparison = {
  /** Signed change of spending against the comparable earlier window. */
  percent: number;
  /** The period is still running, so it is compared at the same point. */
  soFar: boolean;
};

/**
 * The selected period in one glance: the net result first, then what came in
 * and went out, then how spending compares with the period before.
 */
export function AccountActivityCard({
  primary,
  others,
  comparison,
}: {
  primary: AccountActivityTotal;
  others: AccountActivityTotal[];
  comparison: SpendingComparison | null;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { amountsHidden, formatCurrency, formatSignedCurrency } =
    useCurrencyFormat();
  const net = primary.income - primary.expense;
  const netColor =
    amountsHidden || net === 0
      ? theme.foreground
      : net > 0
        ? theme.success
        : theme.danger;

  let compareText = "";
  let compareTone = theme.muted;
  let compareIcon: "trending-down" | "trending-up" | "check" = "check";
  if (comparison && !amountsHidden) {
    const magnitude = Math.abs(comparison.percent);
    if (magnitude < 1) {
      compareText = t("accounts.details.compare.same");
    } else {
      const lower = comparison.percent < 0;
      const percent = magnitude > 999 ? "999+" : String(Math.round(magnitude));
      compareText = lower
        ? comparison.soFar
          ? t("accounts.details.compare.lessSoFar", { percent })
          : t("accounts.details.compare.less", { percent })
        : comparison.soFar
          ? t("accounts.details.compare.moreSoFar", { percent })
          : t("accounts.details.compare.more", { percent });
      compareTone = lower ? theme.success : theme.danger;
      compareIcon = lower ? "trending-down" : "trending-up";
    }
  }

  return (
    <ClerkShellCard
      footer={
        compareText || others.length > 0 ? (
          <View className="gap-2">
            {compareText ? (
              <View className="min-h-6 flex-row items-center gap-2">
                <FilledIcon name={compareIcon} size={15} color={compareTone} />
                <Text
                  className="min-w-0 flex-1"
                  style={{ fontSize: 12.5 }}
                  tone="secondary"
                  variant="captionMedium"
                >
                  {compareText}
                </Text>
              </View>
            ) : null}
            {others.length > 0 ? (
              <View className="flex-row flex-wrap gap-1.5">
                {others.map((total) => (
                  <CodePill
                    // Ranked by volume, which a save can change.
                    key={`${listOrderSignature(others.map((item) => item.currencyCode))}:${total.currencyCode}`}
                  >
                    {`${total.currencyCode} ${
                      amountsHidden
                        ? formatCurrency(0, total.currencyCode)
                        : `+${formatCurrency(total.income, total.currencyCode)} · −${formatCurrency(total.expense, total.currencyCode)}`
                    }`}
                  </CodePill>
                ))}
              </View>
            ) : null}
          </View>
        ) : undefined
      }
      innerClassName="gap-4 p-4"
    >
      <View className="gap-0.5">
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="font-manrope-medium text-[13px] leading-[18px] text-foreground-secondary"
        >
          {t("accounts.details.netChange")}
        </Text>
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          numberOfLines={1}
          selectable={!amountsHidden}
          className="font-manrope-bold text-[30px] leading-[37px] tracking-[-0.9px]"
          style={{ ...TABULAR, color: netColor }}
        >
          {net === 0
            ? formatCurrency(0, primary.currencyCode)
            : formatSignedCurrency(net, primary.currencyCode)}
        </Text>
      </View>

      <RatioBar primary={primary.income} secondary={primary.expense} />

      <View className="flex-row gap-2.5">
        <FigureTile
          dotColor={theme.successSolid}
          label={t("accounts.details.moneyIn")}
          value={formatCurrency(primary.income, primary.currencyCode)}
        />
        <FigureTile
          dotColor={theme.dangerSolid}
          label={t("accounts.details.moneyOut")}
          value={formatCurrency(primary.expense, primary.currencyCode)}
        />
      </View>
    </ClerkShellCard>
  );
}
