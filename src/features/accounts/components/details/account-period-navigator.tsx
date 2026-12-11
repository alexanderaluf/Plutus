import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import { IconKey } from "@/shared/ui/clerk/controls";

/**
 * Steps through periods of the granularity chosen in the bottom dock. One
 * control governs both the activity summary and the transaction list below.
 */
export function AccountPeriodNavigator({
  title,
  subtitle,
  canGoNext,
  showArrows,
  onPrevious,
  onNext,
}: {
  title: string;
  subtitle: string;
  canGoNext: boolean;
  showArrows: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();

  return (
    <View
      className="min-h-[52px] flex-row items-center p-1.5"
      style={[
        {
          backgroundColor: theme.surface,
          borderRadius: 14,
          borderCurve: "continuous",
        },
        elevation("raised", theme.isDark),
      ]}
    >
      {showArrows ? (
        <IconKey
          accessibilityLabel={t("accounts.details.previousPeriod")}
          icon="chevron-left"
          onPress={onPrevious}
        />
      ) : null}
      <View
        accessible
        accessibilityLabel={`${title}, ${subtitle}`}
        accessibilityLiveRegion="polite"
        className="min-w-0 flex-1 items-center px-2"
      >
        <Text
          numberOfLines={1}
          className="text-center font-manrope-semibold text-[14.5px] leading-[19px] text-foreground"
        >
          {title}
        </Text>
        <Text numberOfLines={1} tone="secondary" variant="monoSm">
          {subtitle}
        </Text>
      </View>
      {showArrows ? (
        <IconKey
          accessibilityLabel={t("accounts.details.nextPeriod")}
          disabled={!canGoNext}
          icon="chevron-right"
          onPress={onNext}
        />
      ) : null}
    </View>
  );
}
