import { BottomSheetFlatList, BottomSheet } from "@/shared/ui/app-bottom-sheet";
import {
  SearchField,
  useBottomSheetAwareHandlers,
} from "heroui-native";

import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  useLazySheetMount,
  useLazySheetOpenState,
} from "@/shared/lib/use-post-frame-ready";
import { Text } from "@/shared/ui/app-text";
import { AppBottomSheetPortal } from "@/shared/ui/app-bottom-sheet-portal";
import { CheckRing, ClerkEmptyState } from "@/shared/ui/clerk/controls";
import { CodePill } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { useBottomSheetInitialPositionFix } from "@/shared/ui/use-bottom-sheet-initial-position-fix";

import type { CurrencyOption } from "../data/currencies-data";

type CurrenciesModule = typeof import("../data/currencies-data");
let cachedCurrenciesModule: CurrenciesModule | null = null;
function getCurrenciesModule(): CurrenciesModule {
  if (!cachedCurrenciesModule) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedCurrenciesModule = require("../data/currencies-data") as CurrenciesModule;
  }
  return cachedCurrenciesModule;
}

type CurrencySelectorSheetProps = {
  currencies?: CurrencyOption[];
  isOpen: boolean;
  selectedCode: string;
  closeOnSelect?: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSelect: (currency: CurrencyOption) => void;
};

function CurrencySearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const { onFocus, onBlur } = useBottomSheetAwareHandlers();

  return (
    <SearchField value={value} onChange={onChange}>
      <SearchField.Group>
        <SearchField.SearchIcon>
          <FilledIcon name="magnify" size={17} tone="muted" />
        </SearchField.SearchIcon>
        <SearchField.Input
          accessibilityLabel={t("currency.searchAccessibility")}
          placeholder={t("currency.searchPlaceholder")}
          autoCapitalize="none"
          autoCorrect={false}
          className="rounded-[10px] border border-border bg-surface text-left font-sans"
          onFocus={onFocus}
          onBlur={onBlur}
        />
        <SearchField.ClearButton
          accessibilityLabel={t("currency.clearSearch")}
        />
      </SearchField.Group>
    </SearchField>
  );
}

function CurrencyList({
  currencies,
  isOpen,
  selectedCode,
  onSelect,
  onLayout,
}: Pick<
  CurrencySelectorSheetProps,
  "currencies" | "isOpen" | "selectedCode" | "onSelect"
> & { onLayout?: () => void }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState("");
  const listRef = useRef<ComponentRef<typeof BottomSheetFlatList>>(null);
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) setQuery("");
  }
  useEffect(() => {
    if (isOpen) listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [isOpen]);
  const insets = useSafeAreaInsets();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const normalizedCode = selectedCode.toUpperCase();
  const currenciesModule = getCurrenciesModule();
  const currencyList = currencies ?? currenciesModule.currencies;
  const results = useMemo(
    () => currenciesModule.searchCurrencies(currencyList, query),
    [currenciesModule, currencyList, query],
  );

  return (
    <View onLayout={onLayout} style={{ flex: 1 }}>
      <View className="px-4 pb-3 pt-2">
        <CurrencySearch
          value={query}
          onChange={(value) => {
            setQuery(value);
            listRef.current?.scrollToOffset({ offset: 0, animated: false });
          }}
        />
      </View>

      <BottomSheetFlatList
        ref={listRef}
        data={results}
        extraData={`${normalizedCode}:${language}`}
        keyExtractor={(item: CurrencyOption) => item.code}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingBottom: insets.bottom + 24,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={14}
        maxToRenderPerBatch={16}
        windowSize={5}
        renderItem={({ item }: { item: CurrencyOption }) => {
          const isSelected = item.code === normalizedCode;
          const name = currenciesModule.getCurrencyDisplayName(item, language);
          const flag = currenciesModule.getCurrencyFlag(item.code);

          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={t("currency.optionAccessibility", {
                name,
                code: item.code,
              })}
              className={`my-px min-h-14 flex-row items-center gap-3 rounded-xl px-2.5 py-2 active:bg-surface-secondary ${
                isSelected ? "bg-brand-soft" : ""
              }`}
              onPress={() => onSelect(item)}
            >
              <View
                importantForAccessibility="no-hide-descendants"
                className="clerk-key size-10 items-center justify-center"
              >
                {flag ? (
                  <Text
                    allowFontScaling={false}
                    style={{ fontSize: 20, lineHeight: 26 }}
                  >
                    {flag}
                  </Text>
                ) : (
                  <Text variant="code">{item.code}</Text>
                )}
              </View>
              <Text
                className="min-w-0 flex-1"
                numberOfLines={2}
                variant="bodyMedium"
              >
                {name}
              </Text>
              <CodePill>{item.code}</CodePill>
              <CheckRing checked={isSelected} />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <ClerkEmptyState
            description={t("currency.emptyDescription")}
            icon="magnify-close"
            title={t("currency.emptyTitle")}
          />
        }
      />
    </View>
  );
}

export function CurrencySelectorSheet(props: CurrencySelectorSheetProps) {
  const mounted = useLazySheetMount(props.isOpen);
  if (!mounted) return null;
  return <MountedCurrencySelectorSheet {...props} />;
}

function MountedCurrencySelectorSheet({
  currencies,
  isOpen,
  selectedCode,
  closeOnSelect = true,
  onOpenChange,
  onSelect,
}: CurrencySelectorSheetProps) {
  const insets = useSafeAreaInsets();
  const { effectiveIsOpen, openAfterLayout, canDismiss } =
    useLazySheetOpenState(isOpen);
  const { bindSheet, ...initialPositionFix } =
    useBottomSheetInitialPositionFix(effectiveIsOpen);

  function handleOpenChange(open: boolean) {
    if (!canDismiss(open)) return;
    Keyboard.dismiss();
    onOpenChange(open);
  }

  return (
    <BottomSheet isOpen={effectiveIsOpen} onOpenChange={handleOpenChange}>
      <AppBottomSheetPortal
        isOpen={effectiveIsOpen}
        unstable_accessibilityContainerViewIsModal
      >
        <BottomSheet.Overlay />
        <BottomSheet.Content
          ref={bindSheet}
          containerStyle={initialPositionFix.containerStyle}
          onChange={initialPositionFix.onChange}
          snapPoints={["85%"]}
          topInset={insets.top}
          enableDynamicSizing={false}
          enableOverDrag={false}
          keyboardBehavior="interactive"
          keyboardBlurBehavior="restore"
          android_keyboardInputMode="adjustResize"
          contentContainerClassName="h-full px-0 pb-0"
          backgroundClassName="rounded-t-[22px] bg-overlay"
          handleIndicatorClassName="h-1 w-9 bg-muted/40"
        >
          <CurrencyList
            currencies={currencies}
            isOpen={effectiveIsOpen}
            selectedCode={selectedCode}
            onLayout={openAfterLayout}
            onSelect={(currency) => {
              onSelect(currency);
              if (closeOnSelect) {
                Keyboard.dismiss();
                onOpenChange(false);
              }
            }}
          />
        </BottomSheet.Content>
      </AppBottomSheetPortal>
    </BottomSheet>
  );
}
