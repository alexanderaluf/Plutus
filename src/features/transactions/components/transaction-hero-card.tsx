import { useRef, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import type { TransactionType } from "@/data/model/transaction-record";
import type { Category } from "@/data/selectors/category-selectors";
import { useAppLocalization } from "@/localization/localization-provider";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { elevation } from "@/shared/theme/elevation";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { Keycap, RecordTile } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { RecordIcon } from "@/shared/ui/record-icon";

import {
  getTransactionTypeTone,
  getTransactionTypeVisual,
  parseTransactionAmount,
} from "../transaction-form-helpers";

type TransactionHeroCardProps = {
  type: TransactionType;
  amount: string;
  name: string;
  namePlaceholder: string;
  transactionCurrencyCode: string;
  accountCurrencyCode: string;
  canChangeCurrency: boolean;
  showConversion: boolean;
  selectedCategory?: Category | null;
  exchangeRate: number | null;
  exchangeRateDate: string | null;
  convertedAccountAmount: number | null;
  currencyRateLoading: boolean;
  currencyRateError: string;
  currencyRateNotice: string;
  /** New entries open with the keyboard on the amount: the first thing to type. */
  autoFocusAmount?: boolean;
  disabled?: boolean;
  onChangeAmount: (value: string) => void;
  onChangeName: (value: string) => void;
  onOpenCurrencyPicker: () => void;
};

/**
 * The page's centre of gravity: how much, in which currency, and what for.
 * The type's colour carries the meaning (red out, green in, accent moved);
 * the amount uses the full width and the largest type on the page.
 */
export function TransactionHeroCard({
  type,
  amount,
  name,
  namePlaceholder,
  transactionCurrencyCode,
  accountCurrencyCode,
  canChangeCurrency,
  showConversion,
  selectedCategory,
  exchangeRate,
  exchangeRateDate,
  convertedAccountAmount,
  currencyRateLoading,
  currencyRateError,
  currencyRateNotice,
  autoFocusAmount = false,
  disabled = false,
  onChangeAmount,
  onChangeName,
  onOpenCurrencyPicker,
}: TransactionHeroCardProps) {
  const { t } = useTranslation();
  const { direction } = useAppLocalization();
  const { formatCurrency } = useCurrencyFormat();
  const theme = useAppThemeColors();
  const amountInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const nameInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const typeTone = getTransactionTypeTone(type, theme);
  const { symbol, icon } = getTransactionTypeVisual(type);
  const parsedAmount = parseTransactionAmount(amount);
  const hasPositiveAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const digitCount = amount.trim().length;
  // The number shrinks only when it would otherwise not fit one line.
  const amountFontSize =
    digitCount > 14 ? 30 : digitCount > 11 ? 38 : digitCount > 8 ? 46 : 54;
  const textAlign = direction === "rtl" ? "right" : "left";

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.shell, direction },
        elevation("shell", theme.isDark),
      ]}
    >
      <View
        style={[
          styles.panel,
          { backgroundColor: theme.surface },
          elevation("raised", theme.isDark),
        ]}
      >
        <TopGlow
          color={typeTone}
          intensity={(theme.isDark ? 0.9 : 0.6) * (hasPositiveAmount ? 1 : 0.6)}
        />
      <Pressable
        accessible={false}
        disabled={disabled}
        onPress={() => amountInputRef.current?.focus()}
        style={styles.amountZone}
      >
        <View style={styles.amountMeta}>
          <Keycap
            icon={type === 2 ? "swap-horizontal" : icon}
            size={34}
            tone={typeTone}
          />

          <Pressable
            accessibilityLabel={t("transactions.form.currencyAccessibility", {
              currency: transactionCurrencyCode,
            })}
            accessibilityRole="button"
            accessibilityState={{ disabled: disabled || !canChangeCurrency }}
            disabled={disabled || !canChangeCurrency}
            hitSlop={6}
            onPress={() => {
              Keyboard.dismiss();
              onOpenCurrencyPicker();
            }}
            className={canChangeCurrency ? "clerk-key" : undefined}
            style={({ pressed }) => [
              styles.currencyPill,
              { opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <Text variant="mono">{transactionCurrencyCode}</Text>
            {canChangeCurrency ? (
              <FilledIcon
                name="chevron-down"
                size={15}
                tone="muted"
              />
            ) : null}
          </Pressable>
        </View>

        <View style={styles.amountRow}>
          {type !== 2 ? (
            <Text
              style={[styles.signSymbol, { color: typeTone }]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {symbol}
            </Text>
          ) : null}
          <TextInput
            ref={amountInputRef}
            accessibilityLabel={t("transactions.form.amount")}
            allowFontScaling
            autoFocus={autoFocusAmount}
            editable={!disabled}
            keyboardType="decimal-pad"
            maxLength={30}
            placeholder="0.00"
            placeholderTextColor={colorWithAlpha(theme.foreground, 0.2)}
            returnKeyType="next"
            selectionColor={typeTone}
            value={amount}
            onChangeText={onChangeAmount}
            onSubmitEditing={() => nameInputRef.current?.focus()}
            style={[
              styles.amountInput,
              {
                color: hasPositiveAmount ? theme.foreground : theme.muted,
                fontSize: amountFontSize,
                lineHeight: amountFontSize + 8,
                textAlign,
                writingDirection: direction,
              },
            ]}
          />
        </View>

        {showConversion ? (
          <View style={styles.conversion}>
            <Text className="font-manrope-medium text-[12px] leading-[16px] text-muted">
              {t("transactions.form.transactionCurrency", {
                type: t(
                  type === 1
                    ? "transactions.common.types.income"
                    : "transactions.common.types.expense",
                ),
                currency: transactionCurrencyCode,
              })}
            </Text>
            {currencyRateLoading ? (
              <Text className="font-sans text-[12px] leading-[16px] text-muted">
                {t("transactions.form.currencyRateLoading")}
              </Text>
            ) : null}
            {currencyRateError ? (
              <Text
                accessibilityRole="alert"
                className="font-sans text-[12px] leading-[16px] text-danger"
              >
                {currencyRateError}
              </Text>
            ) : null}
            {currencyRateNotice ? (
              <Text className="font-sans text-[12px] leading-[16px] text-muted">
                {currencyRateNotice}
              </Text>
            ) : null}
            {exchangeRate ? (
              <>
                {convertedAccountAmount !== null ? (
                  <Text
                    className="font-manrope-semibold text-[15px] leading-[20px] text-foreground"
                    style={styles.tabular}
                  >
                    {t("transactions.form.amountInAccountCurrency", {
                      currency: accountCurrencyCode,
                      amount: formatCurrency(
                        convertedAccountAmount,
                        accountCurrencyCode,
                      ),
                    })}
                  </Text>
                ) : null}
                <Text
                  className="font-sans text-[12px] leading-[16px] text-muted"
                  style={styles.tabular}
                >
                  {t("transactions.form.exchangeRateSummary", {
                    from: transactionCurrencyCode,
                    rate: exchangeRate,
                    to: accountCurrencyCode,
                    date: exchangeRateDate ?? "",
                  })}
                </Text>
              </>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      </View>

      <Pressable
        accessible={false}
        disabled={disabled}
        onPress={() => nameInputRef.current?.focus()}
        style={styles.nameZone}
      >
        {selectedCategory ? (
          <RecordTile color={selectedCategory.color} size={34}>
            <RecordIcon
              color={selectedCategory.color}
              name={selectedCategory.icon}
              pathData={selectedCategory.iconPath}
              size={17}
            />
          </RecordTile>
        ) : (
          <Keycap size={34}>
            <FilledIcon name="edit-note" size={17} tone="muted" />
          </Keycap>
        )}

        <TextInput
          ref={nameInputRef}
          accessibilityLabel={t("transactions.form.name")}
          allowFontScaling
          editable={!disabled}
          maxLength={100}
          placeholder={namePlaceholder}
          placeholderTextColor={theme.fieldPlaceholder}
          returnKeyType="done"
          selectionColor={typeTone}
          value={name}
          onChangeText={onChangeName}
          style={[
            styles.nameInput,
            { color: theme.foreground, textAlign, writingDirection: direction },
          ]}
        />

        {name.length > 0 && !disabled ? (
          <Pressable
            accessibilityLabel={t("transactions.selection.deselect", {
              name: t("transactions.form.name"),
            })}
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => onChangeName("")}
            style={({ pressed }) => [
              styles.clearButton,
              {
                backgroundColor: theme.surfaceSecondary,
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            <FilledIcon name="close" size={15} tone="muted" />
          </Pressable>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderCurve: "continuous", padding: 5 },
  panel: { borderRadius: 13, borderCurve: "continuous", overflow: "hidden" },
  amountZone: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 6,
  },
  amountMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 70,
  },
  signSymbol: {
    fontFamily: "Geist_700Bold",
    fontSize: 36,
    lineHeight: 46,
    includeFontPadding: false,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    fontFamily: "Geist_700Bold",
    letterSpacing: -1.8,
    fontVariant: ["tabular-nums"],
  },
  currencyPill: {
    height: 34,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  conversion: {
    gap: 2,
    paddingTop: 2,
  },
  tabular: {
    fontVariant: ["tabular-nums"],
  },
  nameZone: {
    minHeight: 56,
    paddingHorizontal: 10,
    paddingTop: 9,
    paddingBottom: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  nameInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 4,
    fontFamily: "Geist_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  clearButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
