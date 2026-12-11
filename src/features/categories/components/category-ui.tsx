import { useRouter } from "expo-router";
import { Button } from "@/shared/ui/clerk/button";
import { type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, type ViewInstance } from "react-native";
import Animated from "react-native-reanimated";
import { categoryEntrance } from "./category-motion";
import type { Category } from "@/data/selectors/category-selectors";
import type { CategoryType } from "@/data/model/category-record";
import { Text } from "@/shared/ui/app-text";
import { choicePillStyle } from "@/shared/ui/clerk/editor";
import { RecordTile } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { GlassSegmentedControl } from "@/shared/ui/glass-segmented-control";
import { RecordIcon } from "@/shared/ui/record-icon";
import { useAppThemeColors } from "@/shared/theme/app-theme";

export function CategoryHeader({
  title,
  children,
  disabled = false,
}: {
  title: string;
  children?: ReactNode;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <Animated.View
      entering={categoryEntrance()}
      className="flex-row items-center gap-2 px-4 py-2"
    >
      <Button
        isIconOnly
        isDisabled={disabled}
        variant="ghost"
        accessibilityLabel={t("categories.common.back")}
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/")
        }
      >
        <FilledIcon name="arrow-left" size={19} />
      </Button>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        className="flex-1 ps-1"
        style={{ fontSize: 21, lineHeight: 27 }}
        variant="title"
      >
        {title}
      </Text>
      {children}
    </Animated.View>
  );
}

export function CategoryTypeSelector({
  blurTarget,
  minHeight,
  value,
  onChange,
}: {
  blurTarget?: RefObject<ViewInstance | null>;
  minHeight?: number;
  value: CategoryType;
  onChange: (value: CategoryType) => void;
}) {
  const { t } = useTranslation();
  const options = [
    t("categories.common.types.expense"),
    t("categories.common.types.income"),
    t("categories.common.types.transfer"),
  ].map((label, optionValue) => ({
    label,
    value: optionValue as CategoryType,
  }));
  return (
    <GlassSegmentedControl
      accessibilityLabel={t("categories.common.transactionType")}
      blurTarget={blurTarget}
      minHeight={minHeight}
      onChange={onChange}
      options={options}
      value={value}
    />
  );
}

export function CategoryBadge({
  category,
  small = false,
}: {
  category: Category;
  small?: boolean;
}) {
  return (
    <RecordTile color={category.color} size={small ? 36 : 52}>
      <RecordIcon
        name={category.icon}
        pathData={category.iconPath}
        color={category.color}
        size={small ? 17 : 24}
      />
    </RecordTile>
  );
}

export function CategoryChip({
  category,
  selected,
  onPress,
  onLongPress,
}: {
  category?: Category;
  selected?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const theme = useAppThemeColors();
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={450}
      accessibilityHint={
        onLongPress ? t("categories.chip.deleteHint") : undefined
      }
      accessibilityActions={
        onLongPress
          ? [{ name: "delete", label: t("categories.chip.deleteAction") }]
          : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "delete") onLongPress?.();
      }}
      className="min-h-9 flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
      style={choicePillStyle(theme, !!selected, category?.color)}
    >
      {category ? (
        <RecordIcon
          name={category.icon}
          pathData={category.iconPath}
          color={category.color}
          size={16}
        />
      ) : (
        <FilledIcon name="filter" size={15} tone="muted" />
      )}
      <Text
        style={{
          color: selected ? theme.foreground : theme.foregroundSecondary,
          fontSize: 13,
        }}
        variant="chip"
      >
        {category?.name ?? t("categories.common.all")}
      </Text>
    </Pressable>
  );
}
