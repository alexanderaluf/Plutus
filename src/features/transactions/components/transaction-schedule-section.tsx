import { useCalendars } from "expo-localization";
import { useTranslation } from "react-i18next";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";

import type { AppDateFormat } from "@/data/model/backup-document";
import { formatAppDate } from "@/data/model/onboarding";
import { useAppLocalization } from "@/localization/localization-provider";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { DateTimePopover } from "@/shared/ui/date-time-popover";
import { elevation } from "@/shared/theme/elevation";
import { Chip } from "@/shared/ui/clerk/controls";
import { CodePill, Keycap } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";

import {
  formatTransactionTime,
  isTodayDate,
  isYesterdayDate,
} from "../transaction-form-helpers";

type TransactionScheduleSectionProps = {
  date: Date;
  dateFormat: AppDateFormat;
  activePickerMode: "date" | "time" | null;
  disabled?: boolean;
  onQuickPreset: (preset: "today" | "yesterday") => void;
  onOpenPicker: (mode: "date" | "time") => void;
  onDismissPicker: (mode: "date" | "time") => void;
  onUpdateDateTime: (mode: "date" | "time", value: Date) => void;
};

/**
 * Onboarding-compliant Date & Time selector:
 * Formats dates strictly via `_local.dateFormat`, localizes time, and adds
 * one-tap Today / Yesterday shortcuts ahead of the native calendar/time pickers.
 */
export function TransactionScheduleSection({
  date,
  dateFormat,
  activePickerMode,
  disabled = false,
  onQuickPreset,
  onOpenPicker,
  onDismissPicker,
  onUpdateDateTime,
}: TransactionScheduleSectionProps) {
  const { t, i18n } = useTranslation();
  const calendars = useCalendars();
  const { direction } = useAppLocalization();
  const theme = useAppThemeColors();

  const formattedDate = formatAppDate(date, dateFormat);
  const formattedTime = formatTransactionTime(
    date,
    i18n.resolvedLanguage,
    calendars[0]?.uses24hourClock,
  );
  const isToday = isTodayDate(date);
  const isYesterday = isYesterdayDate(date);
  const isCustomDate = !isToday && !isYesterday;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, direction },
        elevation("card", theme.isDark),
      ]}
    >
      {/* Quick Date Bar */}
      <View style={styles.dayRow}>
        <Chip
          accessibilityRole="radio"
          label={t("search.results.today")}
          selected={isToday}
          onPress={() => {
            if (disabled) return;
            Keyboard.dismiss();
            onQuickPreset("today");
          }}
        />
        <Chip
          accessibilityRole="radio"
          label={t("search.results.yesterday")}
          selected={isYesterday}
          onPress={() => {
            if (disabled) return;
            Keyboard.dismiss();
            onQuickPreset("yesterday");
          }}
        />

        <Pressable
          accessibilityLabel={t("transactions.form.changeDate", {
            date: formattedDate,
          })}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => {
            Keyboard.dismiss();
            onOpenPicker("date");
          }}
          className="clerk-key"
          style={({ pressed }) => [
            styles.calendarPill,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <FilledIcon
            color={isCustomDate ? theme.accent : theme.muted}
            name="calendar"
            size={15}
          />
          <Text numberOfLines={1} variant="mono">
            {formattedDate}
          </Text>
          <DateTimePopover
            accentColor={theme.accent}
            isDark={theme.isDark}
            isPresented={activePickerMode === "date"}
            maximumDate={new Date()}
            mode="date"
            title={t("transactions.form.date")}
            value={date}
            onDismiss={() => onDismissPicker("date")}
            onValueChange={(value) => onUpdateDateTime("date", value)}
          />
        </Pressable>
      </View>

      <View
        style={[
          styles.divider,
          { backgroundColor: theme.border },
        ]}
      />

      {/* Localized Time Row */}
      <Pressable
        accessibilityLabel={t("transactions.form.changeTime", {
          time: formattedTime,
        })}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          Keyboard.dismiss();
          onOpenPicker("time");
        }}
        style={({ pressed }) => [
          styles.timeRow,
          { opacity: pressed ? 0.68 : 1 },
        ]}
      >
        <View className="flex-row items-center gap-2.5">
          <Keycap icon="clock" size={32} />
          <Text variant="bodyMedium">
            {t("transactions.form.time")}
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5">
          <CodePill>{formattedTime}</CodePill>
          <FilledIcon name="chevron-right" size={15} tone="muted" />
        </View>

        <DateTimePopover
          accentColor={theme.accent}
          isDark={theme.isDark}
          isPresented={activePickerMode === "time"}
          maximumDate={new Date()}
          mode="time"
          title={t("transactions.form.time")}
          value={date}
          onDismiss={() => onDismissPicker("time")}
          onValueChange={(value) => onUpdateDateTime("time", value)}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderCurve: "continuous" },
  dayRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    padding: 14,
  },
  calendarPill: {
    flexGrow: 1,
    minWidth: 112,
    minHeight: 40,
    paddingHorizontal: 12,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  divider: { height: StyleSheet.hairlineWidth, marginStart: 58 },
  timeRow: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
