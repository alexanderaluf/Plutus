import { useTranslation } from "react-i18next";
import { View } from "react-native";

import {
  useAmountVisibility,
  useCurrencyFormat,
} from "@/shared/lib/use-currency-format";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { IconKey, SplitBar } from "@/shared/ui/clerk/controls";
import {
  ClerkShellCard,
  CodePill,
  InsetTile,
  Keycap,
} from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";

type CurrencyTotals = {
  currencyCode: string;
  assets: number;
  liabilities: number;
  netWorth: number;
};

const TABULAR = { fontVariant: ["tabular-nums" as const] };

/**
 * Net-worth hero card. The first total is the profile currency; other
 * currencies are shown alongside it without implicit conversion.
 */
export function AccountsOverview({
  totals,
  excludedCount,
}: {
  totals: CurrencyTotals[];
  excludedCount: number;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { formatCurrency } = useCurrencyFormat();
  const { hidden, toggle } = useAmountVisibility();
  const [primary, ...others] = totals;

  const isNegative = primary ? primary.netWorth < 0 : false;
  const formattedNetWorth = primary
    ? `${!hidden && isNegative ? "−" : ""}${formatCurrency(
        primary.netWorth,
        primary.currencyCode,
      )}`
    : "";

  return (
    <ClerkShellCard
      background={<TopGlow />}
      footer={
        others.length > 0 || (excludedCount > 0 && !!primary) ? (
          <View className="gap-2">
            {others.length > 0 ? (
              <View className="flex-row flex-wrap gap-1.5">
                {others.map((item) => {
                  const otherNegative = !hidden && item.netWorth < 0;
                  return (
                    <CodePill
                      key={item.currencyCode}
                      tone={otherNegative ? theme.danger : undefined}
                    >
                      {`${item.currencyCode} ${otherNegative ? "−" : ""}${formatCurrency(item.netWorth, item.currencyCode)}`}
                    </CodePill>
                  );
                })}
              </View>
            ) : null}
            {excludedCount > 0 && !!primary ? (
              <View className="flex-row items-center gap-1.5">
                <FilledIcon name="eye-off" size={13} tone="muted" />
                <Text className="min-w-0 flex-1 font-sans text-[12.5px] leading-[16px] text-foreground-secondary">
                  {t("accounts.list.excludedNote", { count: excludedCount })}
                </Text>
              </View>
            ) : null}
          </View>
        ) : undefined
      }
      innerClassName="gap-4 p-4"
      prismatic
    >
      <View className="flex-row items-center gap-3">
        <Keycap icon="wallet" />
        <Text className="min-w-0 flex-1" numberOfLines={1} variant="cardTitle">
          {t("accounts.list.netWorth")}
        </Text>
        {primary ? <CodePill>{primary.currencyCode}</CodePill> : null}
        <IconKey
          accessibilityLabel={t(
            hidden ? "home.overview.showAmounts" : "home.overview.hideAmounts",
          )}
          icon={hidden ? "eye-off" : "eye"}
          iconSize={17}
          onPress={() => void toggle()}
          size={36}
        />
      </View>

      {primary ? (
        <>
          <View className="gap-3">
            <Text
              adjustsFontSizeToFit
              className={`font-manrope-bold text-[34px] leading-[40px] tracking-[-1.1px] ${
                !hidden && isNegative ? "text-danger" : "text-foreground"
              }`}
              minimumFontScale={0.62}
              numberOfLines={1}
              selectable={!hidden}
              style={TABULAR}
            >
              {formattedNetWorth}
            </Text>
            <SplitBar primary={primary.assets} secondary={primary.liabilities} />
          </View>

          <View className="flex-row gap-2.5">
            <FigureTile
              dotColor={theme.successSolid}
              label={t("accounts.summary.assets")}
              toneClass="text-foreground"
              value={formatCurrency(primary.assets, primary.currencyCode)}
            />
            <FigureTile
              dotColor={
                primary.liabilities > 0 ? theme.dangerSolid : theme.muted
              }
              label={t("accounts.summary.liabilities")}
              toneClass={
                !hidden && primary.liabilities > 0
                  ? "text-danger"
                  : "text-foreground"
              }
              value={formatCurrency(primary.liabilities, primary.currencyCode)}
            />
          </View>
        </>
      ) : (
        <Text tone="secondary" variant="caption">
          {t("accounts.list.allExcluded")}
        </Text>
      )}
    </ClerkShellCard>
  );
}

function FigureTile({
  dotColor,
  label,
  value,
  toneClass,
}: {
  dotColor: string;
  label: string;
  value: string;
  toneClass: string;
}) {
  return (
    <InsetTile>
      <View className="flex-row items-center gap-1.5">
        <View
          className="size-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1 font-manrope-medium text-[12px] leading-[16px] text-foreground-secondary"
        >
          {label}
        </Text>
      </View>
      <Text
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        numberOfLines={1}
        className={`font-manrope-semibold text-[17px] leading-[22px] tracking-[-0.3px] ${toneClass}`}
        style={TABULAR}
      >
        {value}
      </Text>
    </InsetTile>
  );
}
