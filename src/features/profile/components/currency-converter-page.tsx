import { EdgeToEdgeScrollView } from "@/shared/ui/edge-to-edge-layout";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View } from "react-native";

import { useLocalData } from "@/data/local-data-provider";
import { convertCurrency } from "@/data/model/exchange-rate";
import { selectExchangeRates } from "@/data/selectors/exchange-rate-selectors";
import { Text } from "@/shared/ui/app-text";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { IconKey } from "@/shared/ui/clerk/controls";
import { Hairline, PageIntro, TrayCard } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";

import {
  currencies,
  getCurrencyDisplayName,
  type CurrencyOption,
} from "../data/currencies-data";
import { useProfiles } from "../profile-provider";
import { CurrencySelectorSheet } from "./currency-selector-sheet";

type CurrencySide = "from" | "to";

function findCurrency(code: string) {
  return currencies.find((currency) => currency.code === code);
}

function CurrencyPanel({
  accessibilityLabel,
  amount,
  currency,
  label,
  loading,
  onChangeAmount,
  onSelectCurrency,
}: {
  accessibilityLabel: string;
  amount: string;
  currency: CurrencyOption;
  label: string;
  loading: boolean;
  onChangeAmount: (value: string) => void;
  onSelectCurrency: () => void;
}) {
  const { i18n } = useTranslation();
  const theme = useAppThemeColors();

  return (
    <View className="gap-3 px-3.5 py-5">
      <View className="flex-row items-center justify-between gap-3">
        <Text tone="secondary" variant="overline">
          {label}
        </Text>
        <Text
          className="max-w-[65%]"
          numberOfLines={1}
          style={{ fontSize: 12.5 }}
          tone="secondary"
          variant="caption"
        >
          {getCurrencyDisplayName(
            currency,
            i18n.resolvedLanguage ?? i18n.language,
          )}
        </Text>
      </View>
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          className="clerk-key h-11 flex-row items-center gap-1.5 px-3"
          onPress={onSelectCurrency}
          style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
        >
          <Text variant="mono">{currency.code}</Text>
          <FilledIcon name="chevron-down" size={14} tone="muted" />
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          className="min-w-0 flex-1 text-right font-manrope-bold text-[28px] text-foreground"
          keyboardType="decimal-pad"
          onChangeText={onChangeAmount}
          placeholder={loading ? "…" : "0"}
          placeholderTextColor={theme.fieldPlaceholder}
          selectionColor={theme.accent}
          style={{ fontVariant: ["tabular-nums"], letterSpacing: -0.8 }}
          value={amount}
        />
      </View>
    </View>
  );
}

export function CurrencyConverterPage() {
  const { t } = useTranslation();
  const { activeProfile } = useProfiles();
  const { document, ensureExchangeRates } = useLocalData();
  const profileCurrency = activeProfile.currencyCode.toUpperCase();
  const fallbackCurrency = currencies[0];
  const [fromCode, setFromCode] = useState(profileCurrency);
  const [toCode, setToCode] = useState(profileCurrency);
  const [amount, setAmount] = useState("1");
  const [activeSide, setActiveSide] = useState<CurrencySide>("from");
  const [rate, setRate] = useState<number | null>(1);
  const [rateDate, setRateDate] = useState("");
  const [isCached, setIsCached] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectorSide, setSelectorSide] = useState<CurrencySide | null>(null);
  const requestId = useRef(0);

  const loadRate = useEffectEvent(
    async (currentRequest: number, sourceCode: string, targetCode: string) => {
      setError("");
      setIsCached(false);
      setRateDate("");

      if (sourceCode === targetCode) {
        setRate(1);
        setIsLoading(false);
        return;
      }

      setRate(null);
      setIsLoading(true);
      try {
        const snapshot = await ensureExchangeRates(sourceCode);
        if (currentRequest !== requestId.current) return;
        const nextRate = snapshot.rates[targetCode];
        if (!nextRate)
          throw new Error(t("converter.noRate", { currency: targetCode }));
        setRate(nextRate);
        setRateDate(snapshot.date);
      } catch (reason: unknown) {
        if (currentRequest !== requestId.current) return;
        const saved = selectExchangeRates(document, sourceCode);
        const savedRate = saved?.rates[targetCode];
        if (saved && savedRate) {
          setRate(savedRate);
          setRateDate(saved.date);
          setIsCached(true);
          setError(t("converter.savedRateNotice"));
          return;
        }
        setError(
          reason instanceof Error ? reason.message : t("converter.loadError"),
        );
      } finally {
        if (currentRequest === requestId.current) setIsLoading(false);
      }
    },
  );

  useEffect(() => {
    const currentRequest = ++requestId.current;
    void loadRate(currentRequest, fromCode, toCode);

    return () => {
      requestId.current += 1;
    };
  }, [fromCode, toCode]);

  const numericAmount = Number(amount.replace(",", "."));
  let convertedAmount = "";
  if (rate !== null && amount.trim() && Number.isFinite(numericAmount)) {
    try {
      convertedAmount = String(
        activeSide === "from"
          ? convertCurrency(numericAmount, rate, toCode)
          : convertCurrency(numericAmount, 1 / rate, fromCode),
      );
    } catch {
      convertedAmount = "";
    }
  }

  const fromAmount = activeSide === "from" ? amount : convertedAmount;
  const toAmount = activeSide === "to" ? amount : convertedAmount;

  const fromCurrency = findCurrency(fromCode) ?? fallbackCurrency;
  const toCurrency = findCurrency(toCode) ?? fallbackCurrency;
  const selectedCode = selectorSide === "to" ? toCode : fromCode;

  function selectCurrency(currency: CurrencyOption) {
    if (selectorSide === "from") setFromCode(currency.code);
    if (selectorSide === "to") setToCode(currency.code);
  }

  return (
    <>
      <EdgeToEdgeScrollView
      entrance
        className="flex-1"
        contentContainerClassName="gap-5 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 28 }}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <PageIntro
          description={t("converter.description")}
          title={t("converter.heading")}
        />

        <TrayCard
          footer={
            (rate !== null && rateDate) || error ? (
              <View className="gap-1">
                {rate !== null && rateDate ? (
                  <Text tone="secondary" variant="monoSm">
                    {t("converter.rate", {
                      from: fromCode,
                      rate,
                      to: toCode,
                      date: rateDate,
                    })}
                  </Text>
                ) : null}
                {error ? (
                  <Text
                    accessibilityRole={isCached ? undefined : "alert"}
                    style={{ fontSize: 12.5 }}
                    tone={isCached ? "secondary" : "danger"}
                    variant="caption"
                  >
                    {error}
                  </Text>
                ) : null}
              </View>
            ) : undefined
          }
        >
          <CurrencyPanel
            accessibilityLabel={t("converter.selectFrom")}
            amount={fromAmount}
            currency={fromCurrency}
            label={t("converter.from")}
            loading={isLoading && activeSide === "to"}
            onChangeAmount={(value) => {
              setActiveSide("from");
              setAmount(value);
            }}
            onSelectCurrency={() => setSelectorSide("from")}
          />
          <View className="z-10 -my-[19px] items-center">
            <IconKey
              accessibilityLabel={t("converter.swap")}
              onPress={() => {
                setFromCode(toCode);
                setToCode(fromCode);
                setActiveSide((current) =>
                  current === "from" ? "to" : "from",
                );
              }}
              size={38}
            >
              <FilledIcon
                name="swap-horizontal"
                size={17}
                style={{ transform: [{ rotate: "90deg" }] }}
              />
            </IconKey>
          </View>
          <Hairline />
          <CurrencyPanel
            accessibilityLabel={t("converter.selectTo")}
            amount={toAmount}
            currency={toCurrency}
            label={t("converter.to")}
            loading={isLoading && activeSide === "from"}
            onChangeAmount={(value) => {
              setActiveSide("to");
              setAmount(value);
            }}
            onSelectCurrency={() => setSelectorSide("to")}
          />
        </TrayCard>
      </EdgeToEdgeScrollView>

      <CurrencySelectorSheet
        currencies={currencies}
        isOpen={selectorSide !== null}
        onOpenChange={(open) => {
          if (!open) setSelectorSide(null);
        }}
        onSelect={selectCurrency}
        selectedCode={selectedCode}
      />
    </>
  );
}
