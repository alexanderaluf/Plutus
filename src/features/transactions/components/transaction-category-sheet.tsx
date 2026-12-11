import {
  BottomSheetScrollView,
  BottomSheet,
} from "@/shared/ui/app-bottom-sheet";

import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBottomSheetPortal } from "@/shared/ui/app-bottom-sheet-portal";
import { useBottomSheetInitialPositionFix } from "@/shared/ui/use-bottom-sheet-initial-position-fix";
import { ListRow } from "@/shared/ui/clerk/controls";
import { SheetGroup, SheetHeader } from "@/shared/ui/clerk/sheet";
import { Hairline, RecordTile, SectionLabel } from "@/shared/ui/clerk/surfaces";
import { RecordIcon } from "@/shared/ui/record-icon";

import type { TransactionOption } from "./transaction-selection-section";

/** A chosen row is shown by the category's own colour, never a check mark. */
function CategoryRow({
  option,
  selected,
  multiple,
  subtitle,
  onPress,
}: {
  option: TransactionOption;
  selected: boolean;
  multiple: boolean;
  subtitle?: string;
  onPress: () => void;
}) {
  return (
    <ListRow
      accessibilityLabel={option.name}
      accessibilityRole={multiple ? "checkbox" : "radio"}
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
      subtitle={subtitle}
      title={option.name}
    />
  );
}

/**
 * A main category and its subcategories. Single choice (a transaction) picks
 * one row and closes; multiple choice (a budget, via `selectedIds` and
 * `onToggle`) toggles rows and stays open until dismissed.
 */
export function TransactionCategorySheet({
  parent,
  options,
  selectedId = "",
  selectedIds,
  onSelect,
  onToggle,
  onDismiss,
}: {
  parent: TransactionOption;
  options: TransactionOption[];
  selectedId?: string;
  selectedIds?: readonly string[];
  onSelect?: (id: string) => void;
  onToggle?: (id: string) => void;
  onDismiss: () => void;
}) {
  const multiple = Boolean(onToggle);
  const isChosen = (id: string) =>
    multiple ? Boolean(selectedIds?.includes(id)) : selectedId === id;
  const { t } = useTranslation();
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

  function select(id: string) {
    if (onToggle) {
      onToggle(id);
      return;
    }
    setIsOpen(false);
    onSelect?.(selectedId === id ? "" : id);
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
          ref={bindSheet}
          containerStyle={initialPositionFix.containerStyle}
          onChange={initialPositionFix.onChange}
          snapPoints={["72%"]}
          enableDynamicSizing={false}
          enableOverDrag={false}
          topInset={insets.top}
          contentContainerClassName="h-full px-0 pb-0 pt-2"
          backgroundClassName="rounded-t-[22px] bg-overlay"
          handleIndicatorClassName="h-1 w-9 bg-muted/40"
        >
          <View onLayout={openAfterLayout} className="flex-1">
            <View className="border-b border-border px-5 pb-3.5 pt-1">
              <SheetHeader
                title={t("transactions.categorySheet.title", {
                  name: parent.name,
                })}
              />
            </View>
            <BottomSheetScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingTop: 14,
                // Keeps the last row clear of the Android navigation buttons.
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              }}
            >
              <SheetGroup>
                <CategoryRow
                  option={parent}
                  multiple={multiple}
                  selected={isChosen(parent.id)}
                  subtitle={t("transactions.categorySheet.parentOption")}
                  onPress={() => select(parent.id)}
                />
              </SheetGroup>
              {options.length ? (
                <View className="gap-2 pt-4">
                  <SectionLabel>
                    {t("transactions.categorySheet.subcategories")}
                  </SectionLabel>
                  <SheetGroup>
                    {options.map((child, index) => (
                      <View key={child.id}>
                        {index > 0 ? <Hairline inset={62} /> : null}
                        <CategoryRow
                          option={child}
                          multiple={multiple}
                          selected={isChosen(child.id)}
                          subtitle={child.description}
                          onPress={() => select(child.id)}
                        />
                      </View>
                    ))}
                  </SheetGroup>
                </View>
              ) : null}
            </BottomSheetScrollView>
          </View>
        </BottomSheet.Content>
      </AppBottomSheetPortal>
    </BottomSheet>
  );
}
