import type { RefObject } from "react";
import { StyleSheet, View, type ViewInstance } from "react-native";
import { useTranslation } from "react-i18next";

import { formatAppDate } from "@/data/model/onboarding";
import type { AppDateFormat } from "@/data/model/backup-document";
import { Text } from "@/shared/ui/app-text";
import { IconKey } from "@/shared/ui/clerk/controls";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";

type Props = {
  start: Date;
  end: Date;
  isCurrent: boolean;
  dateFormat: AppDateFormat;
  onPrevious: () => void;
  onNext: () => void;
  /** Set when the picker floats over scrolling content: it gets a shadow. */
  blurTarget?: RefObject<ViewInstance | null>;
};

export function TransactionMonthSelector({
  start,
  end,
  isCurrent,
  dateFormat,
  onPrevious,
  onNext,
  blurTarget,
}: Props) {
  const { i18n, t } = useTranslation();
  const colors = useAppThemeColors();
  const lastDay = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate() - 1,
  );
  const label = isCurrent
    ? t("home.monthSelector.thisMonth")
    : start.toLocaleDateString(i18n.resolvedLanguage, {
        month: "long",
        ...(start.getFullYear() !== new Date().getFullYear()
          ? { year: "numeric" }
          : {}),
      });
  const range = `${formatAppDate(start, dateFormat)} – ${formatAppDate(lastDay, dateFormat)}`;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface },
        elevation(blurTarget ? "pinned" : "raised", colors.isDark),
      ]}
    >
      <IconKey
        accessibilityLabel={t("home.monthSelector.previousMonth")}
        icon="chevron-left"
        onPress={onPrevious}
      />
      <View
        style={styles.label}
        accessible
        accessibilityLabel={`${label}, ${range}`}
        accessibilityLiveRegion="polite"
      >
        <Text
          className="font-manrope-semibold text-[14.5px] leading-[19px] text-foreground"
          style={styles.center}
        >
          {label}
        </Text>
        <Text tone="secondary" variant="monoSm" style={styles.center}>
          {range}
        </Text>
      </View>
      <IconKey
        accessibilityLabel={t("home.monthSelector.nextMonth")}
        disabled={isCurrent}
        icon="chevron-right"
        onPress={onNext}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderCurve: "continuous",
    marginTop: 8,
    padding: 6,
  },
  label: { flex: 1, paddingVertical: 2 },
  center: { textAlign: "center" },
});
