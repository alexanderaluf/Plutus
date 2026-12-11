import {
  BottomSheet,
  BottomSheetScrollView,
} from "@/shared/ui/app-bottom-sheet";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppLocalization } from "@/localization/localization-provider";
import { AppBottomSheetPortal } from "@/shared/ui/app-bottom-sheet-portal";
import { ActionButton } from "@/shared/ui/clerk/button";
import { ClerkEmptyState, ListRow } from "@/shared/ui/clerk/controls";
import { SheetGroup, SheetHeader } from "@/shared/ui/clerk/sheet";
import { Hairline, RecordTile } from "@/shared/ui/clerk/surfaces";
import { RecordIcon } from "@/shared/ui/record-icon";
import { useBottomSheetInitialPositionFix } from "@/shared/ui/use-bottom-sheet-initial-position-fix";

import type { TransactionOption } from "./transaction-selection-section";

function OptionRow({
  option,
  selected,
  onPress,
}: {
  option: TransactionOption;
  selected: boolean;
  onPress: () => void;
}) {
  const { direction } = useAppLocalization();

  return (
    <View style={{ direction }}>
      <ListRow
        accessibilityLabel={option.name}
        leading={
          <RecordTile color={option.color} size={36}>
            <RecordIcon
              color={option.color}
              name={option.icon}
              pathData={option.iconPath}
              size={17}
            />
          </RecordTile>
        }
        onPress={onPress}
        selected={selected}
        subtitle={option.description}
        title={option.name}
      />
    </View>
  );
}

type TransactionOptionPickerSheetProps = {
  title: string;
  options: TransactionOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  onDismiss: () => void;
  onAdd?: () => void;
};

/**
 * Reusable single-select bottom sheet for secondary transaction links
 * (Budget, Label, Loan, Place, Payee). Tapping the selected option clears it.
 */
export function TransactionOptionPickerSheet({
  title,
  options,
  selectedId,
  onSelect,
  onDismiss,
  onAdd,
}: TransactionOptionPickerSheetProps) {
  const { t } = useTranslation();
  const { direction } = useAppLocalization();
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(Platform.OS === "ios");
  const { bindSheet, ...initialPositionFix } =
    useBottomSheetInitialPositionFix(isOpen);
  const opened = useRef(Platform.OS === "ios");
  const openingFrame = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openingFrame.current !== null)
        cancelAnimationFrame(openingFrame.current);
    };
  }, []);

  function openAfterLayout() {
    if (opened.current || openingFrame.current !== null) return;
    openingFrame.current = requestAnimationFrame(() => {
      openingFrame.current = null;
      opened.current = true;
      setIsOpen(true);
    });
  }

  function close() {
    setIsOpen(false);
    onDismiss();
  }

  function pick(id: string) {
    setIsOpen(false);
    onSelect(selectedId === id ? "" : id);
    onDismiss();
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open && opened.current && isOpen) close();
      }}
    >
      <AppBottomSheetPortal
        isOpen={isOpen}
        unstable_accessibilityContainerViewIsModal
      >
        <BottomSheet.Overlay />
        <BottomSheet.Content
          backgroundClassName="rounded-t-[22px] bg-overlay"
          ref={bindSheet}
          containerStyle={initialPositionFix.containerStyle}
          contentContainerClassName="h-full px-0 pb-0 pt-2"
          enableDynamicSizing={false}
          enableOverDrag={false}
          handleIndicatorClassName="h-1 w-9 bg-muted/40"
          snapPoints={["62%"]}
          topInset={insets.top}
          onChange={initialPositionFix.onChange}
        >
          <View className="flex-1" style={{ direction }} onLayout={openAfterLayout}>
            <View className="border-b border-border px-5 pb-3.5 pt-1">
              <SheetHeader
                title={title}
                trailing={
                  onAdd ? (
                    <ActionButton
                      accessibilityLabel={t(
                        "transactions.selection.addAccessibility",
                        { title },
                      )}
                      icon="plus"
                      label={t("transactions.selection.add")}
                      onPress={() => {
                        close();
                        onAdd();
                      }}
                      size="sm"
                      variant="secondary"
                    />
                  ) : null
                }
              />
            </View>

            <BottomSheetScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingTop: 14,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              }}
            >
              {options.length > 0 ? (
                <SheetGroup>
                  {options.map((option, index) => (
                    <View key={option.id}>
                      {index > 0 ? <Hairline inset={62} /> : null}
                      <OptionRow
                        option={option}
                        selected={option.id === selectedId}
                        onPress={() => pick(option.id)}
                      />
                    </View>
                  ))}
                </SheetGroup>
              ) : (
                <ClerkEmptyState
                  description={t("transactions.selection.empty", { title })}
                  icon="tag"
                />
              )}
            </BottomSheetScrollView>
          </View>
        </BottomSheet.Content>
      </AppBottomSheetPortal>
    </BottomSheet>
  );
}
