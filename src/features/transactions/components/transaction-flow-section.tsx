import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";

import type { TransactionType } from "@/data/model/transaction-record";
import {
  categoryDescendants,
  categoryHasChildren,
  categoryRootIdIn,
  type Category,
} from "@/data/selectors/category-selectors";
import { useAppLocalization } from "@/localization/localization-provider";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { elevation } from "@/shared/theme/elevation";
import { CheckRing, IconKey } from "@/shared/ui/clerk/controls";
import { CodePill, RecordTile } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { RecordIcon } from "@/shared/ui/record-icon";

import type { Account } from "../transaction-form-helpers";
import { TransactionCategorySheet } from "./transaction-category-sheet";
import type { TransactionOption } from "./transaction-selection-section";

function categoryToOption(category: Category): TransactionOption {
  return {
    id: category.id,
    name: category.name,
    description: "",
    icon: category.icon,
    iconPath: category.iconPath,
    color: category.color,
  };
}

/** A section: quiet sentence-case label, optional status, and an add button. */
function SectionCard({
  label,
  status,
  addLabel,
  disabled,
  onAdd,
  children,
  flush = false,
}: {
  label: string;
  status?: ReactNode;
  addLabel: string;
  disabled: boolean;
  onAdd: () => void;
  children: ReactNode;
  /** Horizontal rails run to the card edges. */
  flush?: boolean;
}) {
  const theme = useAppThemeColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface },
        elevation("card", theme.isDark),
      ]}
    >
      <View style={[styles.sectionHeader, styles.inset]}>
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            tone="secondary"
            variant="overline"
          >
            {label}
          </Text>
          {status}
        </View>
        <AddButton label={addLabel} disabled={disabled} onPress={onAdd} />
      </View>
      <View style={flush ? undefined : styles.inset}>{children}</View>
    </View>
  );
}

function AddButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <IconKey
      accessibilityLabel={label}
      disabled={disabled}
      icon="plus"
      iconSize={15}
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      size={30}
      style={styles.addButton}
    />
  );
}

function AccountRail({
  accounts,
  selectedId,
  disabled,
  emptyLabel,
  onSelect,
  onAdd,
}: {
  accounts: readonly Account[];
  selectedId: string;
  disabled: boolean;
  emptyLabel: string;
  onSelect: (accountId: string) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const { direction } = useAppLocalization();
  const { amountsHidden, formatBalance } = useCurrencyFormat();
  const theme = useAppThemeColors();

  if (accounts.length === 0) {
    return (
      <Pressable
        accessibilityLabel={t("transactions.selection.addAccessibility", {
          title: emptyLabel,
        })}
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => {
          Keyboard.dismiss();
          onAdd();
        }}
        style={({ pressed }) => [
          styles.emptyTile,
          styles.inset,
          {
            borderColor: theme.fieldBorder,
            opacity: pressed ? 0.72 : 1,
          },
        ]}
      >
        <FilledIcon name="plus" size={16} tone="muted" />
        <Text className="flex-1 font-manrope-semibold text-[15px] text-foreground">
          {emptyLabel}
        </Text>
      </Pressable>
    );
  }

  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.railContent, { direction }]}
    >
      {accounts.map((account) => {
        const selected = account.id === selectedId;
        const negative = !amountsHidden && account.balance < 0;

        return (
          <Pressable
            key={account.id}
            accessibilityLabel={account.name}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              Keyboard.dismiss();
              onSelect(account.id);
            }}
            style={({ pressed }) => [
              styles.accountCard,
              {
                backgroundColor: selected
                  ? theme.isDark
                    ? "#2a2a33"
                    : "#ffffff"
                  : theme.surfaceSecondary,
                borderColor: selected ? theme.accentSolid : theme.border,
                opacity: pressed ? 0.75 : 1,
              },
              selected ? elevation("thumb", theme.isDark) : undefined,
            ]}
          >
            <View style={styles.accountTop}>
              <RecordTile color={account.color} size={32}>
                <RecordIcon
                  color={account.color}
                  name={account.icon}
                  pathData={account.iconPath}
                  size={16}
                />
              </RecordTile>
              <CheckRing checked={selected} />
            </View>
            <View className="gap-0.5">
              <Text
                numberOfLines={1}
                className="font-manrope-semibold text-[15px] leading-[20px] text-foreground"
              >
                {account.name}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.balance,
                  {
                    color: negative ? theme.danger : theme.foregroundSecondary,
                  },
                ]}
              >
                {formatBalance(account.balance, account.currencyCode)}
                {amountsHidden ? ` · ${account.currencyCode}` : ""}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Categories as one-tap pills, most used first. A choice fills with the
 * category's own colour so the selection reads from across the screen.
 */
export function TransactionCategoryCard({
  type,
  categories,
  rootCategories,
  selectedCategoryId,
  disabled = false,
  onSelectCategory,
  onAddCategory,
}: {
  type: TransactionType;
  categories: Category[];
  /** Top-level categories of this type, already in display order. */
  rootCategories: Category[];
  selectedCategoryId: string;
  disabled?: boolean;
  onSelectCategory: (categoryId: string) => void;
  onAddCategory: () => void;
}) {
  const { t } = useTranslation();
  const { direction } = useAppLocalization();
  const theme = useAppThemeColors();
  const [sheetParent, setSheetParent] = useState<TransactionOption | null>(
    null,
  );
  const selectedCategory = categories.find(
    (category) => category.id === selectedCategoryId,
  );
  const selectedRootId = selectedCategoryId
    ? categoryRootIdIn(categories, selectedCategoryId)
    : "";
  if (type === 2 && rootCategories.length === 0 && !selectedCategoryId)
    return null;
  const sheetOptions = sheetParent
    ? categoryDescendants(categories, sheetParent.id).map(categoryToOption)
    : [];

  return (
    <View style={{ direction }}>
      <SectionCard
        label={t("transactions.common.fields.category")}
        addLabel={t("transactions.selection.addAccessibility", {
          title: t("transactions.common.fields.category"),
        })}
        disabled={disabled}
        onAdd={onAddCategory}
      >
        {rootCategories.length > 0 ? (
          // Keep the chips' parent a real native view: a style-only View is
          // flattened, and keyed chip moves are then re-parented into the
          // card, which the Android mounting layer can fail on.
          <View collapsable={false} style={styles.categoryWrap}>
            {rootCategories.map((root) => {
              const selected = root.id === selectedRootId;
              const hasChildren = categoryHasChildren(categories, root.id);
              // A chosen subcategory shows on its parent's pill.
              const shown =
                selected && selectedCategory ? selectedCategory : root;

              return (
                <Pressable
                  key={root.id}
                  accessibilityLabel={
                    selected && shown !== root
                      ? `${root.name}, ${shown.name}`
                      : root.name
                  }
                  accessibilityRole={hasChildren ? "button" : "radio"}
                  accessibilityState={
                    hasChildren ? { disabled } : { checked: selected, disabled }
                  }
                  disabled={disabled}
                  onPress={() => {
                    Keyboard.dismiss();
                    if (hasChildren) {
                      setSheetParent(categoryToOption(root));
                      return;
                    }
                    onSelectCategory(
                      selectedCategoryId === root.id ? "" : root.id,
                    );
                  }}
                  style={({ pressed }) => [
                    styles.categoryPill,
                    {
                      backgroundColor: selected
                        ? colorWithAlpha(shown.color, theme.isDark ? 0.24 : 0.12)
                        : theme.isDark
                          ? "rgba(255,255,255,0.03)"
                          : theme.surface,
                      borderColor: selected ? shown.color : theme.border,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.categoryIcon,
                      {
                        backgroundColor: colorWithAlpha(
                          shown.color,
                          theme.isDark ? 0.26 : 0.14,
                        ),
                      },
                    ]}
                  >
                    <RecordIcon
                      color={shown.color}
                      name={shown.icon}
                      pathData={shown.iconPath}
                      size={15}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.categoryLabel,
                      {
                        color: selected
                          ? theme.foreground
                          : theme.foregroundSecondary,
                      },
                    ]}
                  >
                    {shown.name}
                  </Text>
                  {hasChildren && selected ? (
                    <Pressable
                      accessibilityLabel={t("transactions.selection.deselect", {
                        name: shown.name,
                      })}
                      accessibilityRole="button"
                      disabled={disabled}
                      hitSlop={10}
                      onPress={() => onSelectCategory("")}
                      style={({ pressed }) => [
                        styles.pillClear,
                        {
                          backgroundColor: colorWithAlpha(theme.foreground, 0.1),
                          opacity: pressed ? 0.6 : 1,
                        },
                      ]}
                    >
                      <FilledIcon name="close" size={12} />
                    </Pressable>
                  ) : hasChildren ? (
                    <FilledIcon
                      color={theme.muted}
                      name="chevron-right"
                      size={13}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Pressable
            accessibilityLabel={t("transactions.selection.addAccessibility", {
              title: t("transactions.common.fields.category"),
            })}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => {
              Keyboard.dismiss();
              onAddCategory();
            }}
            style={({ pressed }) => [
              styles.emptyTile,
              {
                borderColor: theme.fieldBorder,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <FilledIcon name="plus" size={16} tone="muted" />
            <Text className="font-manrope-semibold text-[14.5px] text-foreground">
              {t("transactions.form.selectCategory")}
            </Text>
          </Pressable>
        )}
      </SectionCard>

      {sheetParent ? (
        <TransactionCategorySheet
          options={sheetOptions}
          parent={sheetParent}
          selectedId={selectedCategoryId}
          onDismiss={() => setSheetParent(null)}
          onSelect={onSelectCategory}
        />
      ) : null}
    </View>
  );
}

/**
 * Where the money is: one account for expense and income, or a route for a
 * transfer — From, a swap, then To (limited to the same currency).
 */
export function TransactionAccountCard({
  type,
  accounts,
  selectedAccountId,
  destinationAccountId,
  disabled = false,
  onSelectAccount,
  onSelectDestinationAccount,
  onSwapAccounts,
  onAddAccount,
}: {
  type: TransactionType;
  /** Already in display order (default account first). */
  accounts: readonly Account[];
  selectedAccountId: string;
  destinationAccountId: string;
  disabled?: boolean;
  onSelectAccount: (accountId: string) => void;
  onSelectDestinationAccount: (accountId: string) => void;
  onSwapAccounts: () => void;
  onAddAccount: () => void;
}) {
  const { t } = useTranslation();
  const { direction } = useAppLocalization();
  const theme = useAppThemeColors();
  const selectedAccount = accounts.find(
    (account) => account.id === selectedAccountId,
  );
  const destinationAccounts = accounts.filter(
    (account) =>
      account.id !== selectedAccountId &&
      (!selectedAccount ||
        account.currencyCode === selectedAccount.currencyCode),
  );
  const canSwap =
    Boolean(selectedAccount) &&
    accounts.some((account) => account.id === destinationAccountId);

  if (type !== 2)
    return (
      <View style={{ direction }}>
        <SectionCard
          flush
          label={t("transactions.common.fields.account")}
          addLabel={t("transactions.selection.addAccessibility", {
            title: t("transactions.common.fields.account"),
          })}
          disabled={disabled}
          onAdd={onAddAccount}
        >
          <AccountRail
            accounts={accounts}
            disabled={disabled}
            emptyLabel={t("transactions.form.selectAccount")}
            selectedId={selectedAccountId}
            onAdd={onAddAccount}
            onSelect={onSelectAccount}
          />
        </SectionCard>
      </View>
    );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, direction },
        elevation("card", theme.isDark),
      ]}
    >
      <View style={[styles.sectionHeader, styles.inset]}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="flex-1"
          tone="secondary"
          variant="overline"
        >
          {t("transactions.common.fields.transferFrom")}
        </Text>
        <AddButton
          label={t("transactions.selection.addAccessibility", {
            title: t("transactions.common.fields.transferFrom"),
          })}
          disabled={disabled}
          onPress={onAddAccount}
        />
      </View>
      <AccountRail
        accounts={accounts}
        disabled={disabled}
        emptyLabel={t("transactions.form.selectAccount")}
        selectedId={selectedAccountId}
        onAdd={onAddAccount}
        onSelect={onSelectAccount}
      />

      <View style={[styles.bridge, styles.inset]}>
        <View
          style={[
            styles.bridgeLine,
            { backgroundColor: colorWithAlpha(theme.border, 0.85) },
          ]}
        />
        <Pressable
          accessibilityLabel={t("transactions.common.types.transfer")}
          accessibilityRole="button"
          accessibilityState={{ disabled: disabled || !canSwap }}
          disabled={disabled || !canSwap}
          hitSlop={8}
          onPress={() => {
            Keyboard.dismiss();
            onSwapAccounts();
          }}
          style={({ pressed }) => [
            styles.swapButton,
            {
              backgroundColor: theme.isDark ? "#26262e" : "#ffffff",
              opacity: !canSwap ? 0.45 : pressed ? 0.72 : 1,
            },
            elevation("secondary", theme.isDark),
          ]}
        >
          <FilledIcon
            name="swap-horizontal"
            size={18}
            style={{ transform: [{ rotate: "90deg" }] }}
          />
        </Pressable>
        <View
          style={[
            styles.bridgeLine,
            { backgroundColor: colorWithAlpha(theme.border, 0.85) },
          ]}
        />
      </View>

      <View style={[styles.sectionHeader, styles.inset]}>
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            className="shrink"
            tone="secondary"
            variant="overline"
          >
            {t("transactions.common.fields.transferTo")}
          </Text>
          {selectedAccount ? (
            <CodePill>{selectedAccount.currencyCode}</CodePill>
          ) : null}
        </View>
        <AddButton
          label={t("transactions.selection.addAccessibility", {
            title: t("transactions.common.fields.transferTo"),
          })}
          disabled={disabled}
          onPress={onAddAccount}
        />
      </View>
      <View style={styles.railBottom}>
        <AccountRail
          accounts={destinationAccounts}
          disabled={disabled}
          emptyLabel={t("transactions.form.selectDestinationAccount")}
          selectedId={destinationAccountId}
          onAdd={onAddAccount}
          onSelect={onSelectDestinationAccount}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderCurve: "continuous",
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
  },
  inset: { marginHorizontal: 14 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 30,
  },
  addButton: { borderRadius: 8 },
  railContent: {
    paddingHorizontal: 14,
    paddingVertical: 2,
    gap: 8,
    alignItems: "stretch",
  },
  railBottom: { marginTop: -2 },
  accountCard: {
    width: 150,
    minHeight: 92,
    padding: 11,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    justifyContent: "space-between",
    gap: 10,
  },
  accountTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  balance: {
    fontFamily: "GeistMono_400Regular",
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ["tabular-nums"],
  },
  emptyTile: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderCurve: "continuous",
    borderStyle: "dashed",
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  bridge: { flexDirection: "row", alignItems: "center", gap: 10 },
  bridgeLine: { flex: 1, height: StyleSheet.hairlineWidth },
  swapButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  categoryPill: {
    minHeight: 38,
    maxWidth: "100%",
    paddingStart: 5,
    paddingEnd: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  categoryIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  pillClear: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryLabel: {
    fontFamily: "Geist_500Medium",
    fontSize: 13.5,
    lineHeight: 18,
    flexShrink: 1,
  },
});
