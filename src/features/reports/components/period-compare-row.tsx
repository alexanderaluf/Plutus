import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { Keycap } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

/**
 * A labelled way into the period review. The bottom-bar action opens the same
 * sheet and shares this icon, so the row also explains what that button does.
 */
export function PeriodCompareRow({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="clerk-card flex-row items-center gap-3 p-3.5"
      style={({ pressed }) => ({ opacity: pressed ? 0.68 : 1 })}
    >
      <Keycap icon="query-stats" tone={theme.accent} size={40} />
      <View className="min-w-0 flex-1">
        <Text variant="cardTitle">{t("reports.overview.compareTitle")}</Text>
        <Text tone="secondary" variant="caption" style={{ fontSize: 12.5 }}>
          {t("reports.overview.compareDescription")}
        </Text>
      </View>
      <FilledIcon name="chevron-right" size={16} tone="muted" />
    </Pressable>
  );
}
