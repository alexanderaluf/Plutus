import { SearchField } from "heroui-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { useAmountVisibility } from "@/shared/lib/use-currency-format";
import { Text } from "@/shared/ui/app-text";
import { IconKey } from "@/shared/ui/clerk/controls";
import { FilledIcon } from "@/shared/ui/filled-icon";

type SearchToolbarProps = {
  value: string;
  activeFilters: number;
  onChange: (value: string) => void;
  onOpenFilters: () => void;
};

export function SearchToolbar({
  value,
  activeFilters,
  onChange,
  onOpenFilters,
}: SearchToolbarProps) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { hidden, toggle } = useAmountVisibility();
  const active = activeFilters > 0;

  return (
    <View className="flex-row items-center gap-2.5">
      <View className="flex-1">
        <SearchField value={value} onChange={onChange}>
          <SearchField.Group className="clerk-key min-h-12">
            <SearchField.SearchIcon>
              <FilledIcon name="magnify" size={18} tone="muted" />
            </SearchField.SearchIcon>
            <SearchField.Input
              accessibilityLabel={t("search.field.accessibility")}
              autoCapitalize="none"
              autoCorrect={false}
              className="text-left font-sans"
              placeholder={t("search.field.placeholder")}
              returnKeyType="search"
            />
            <SearchField.ClearButton
              accessibilityLabel={t("search.field.clear")}
            >
              <FilledIcon name="close" size={18} tone="muted" />
            </SearchField.ClearButton>
          </SearchField.Group>
        </SearchField>
      </View>

      <IconKey
        accessibilityLabel={t(
          hidden ? "home.overview.showAmounts" : "home.overview.hideAmounts",
        )}
        icon={hidden ? "eye-off" : "eye"}
        onPress={() => void toggle()}
        selected={hidden}
        size={48}
      />

      <View>
        <IconKey
          accessibilityLabel={
            active
              ? t("search.openFiltersActive", { count: activeFilters })
              : t("search.openFilters")
          }
          icon="tune"
          onPress={onOpenFilters}
          size={48}
        />
        {active ? (
          <View
            pointerEvents="none"
            className="absolute -end-1.5 -top-1.5 min-w-5 items-center justify-center rounded-full px-1"
            style={{
              height: 20,
              backgroundColor: theme.accentSolid,
              borderWidth: 2,
              borderColor: theme.background,
            }}
          >
            <Text
              className="font-manrope-bold text-[10px]"
              style={{ color: "#ffffff" }}
            >
              {activeFilters}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
