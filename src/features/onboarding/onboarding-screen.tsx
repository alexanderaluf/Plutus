import { AppAlert } from "@/shared/ui/app-alert";
import { haptics } from "@/shared/lib/haptics";
import {
  TopSafeAreaGradient,
  BottomSafeAreaGradient,
} from "@/shared/ui/safe-area-gradients";
import {
  commitStagedAttachments,
  discardStagedAttachments,
  stageAttachments,
} from "@/data/attachments/attachment-store";
import { pickAndImportBackup } from "@/data/backup/backup-service";
import { useLocalData } from "@/data/local-data-provider";
import {
  DATE_FORMATS,
  type AppDateFormat,
  type AppLanguage,
} from "@/data/model/backup-document";
import { cloneBackupDocument } from "@/data/model/normalize-backup";
import {
  completeSetup,
  formatAppDate,
  getSetupStatus,
  withBaseCategories,
} from "@/data/model/onboarding";
import { CurrencySelectorSheet } from "@/features/profile/components/currency-selector-sheet";
import {
  currencies,
  type CurrencyOption,
} from "@/features/profile/data/currencies-data";
import { LANGUAGE_OPTIONS } from "@/localization/languages";
import { useAppLocalization } from "@/localization/localization-provider";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { HeaderDots } from "@/shared/ui/clerk/backgrounds";
import { BevelFill, primaryFill } from "@/shared/ui/clerk/button";
import { CheckRing } from "@/shared/ui/clerk/controls";
import { CodePill, Keycap } from "@/shared/ui/clerk/surfaces";
import { elevation } from "@/shared/theme/elevation";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeInLeft,
  FadeOutLeft,
  LinearTransition,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const STEPS = [
  "language",
  "welcome",
  "control",
  "name",
  "currency",
  "date",
  "month",
  "week",
] as const;
const ICONS: FilledIconName[] = [
  "translate",
  "wallet",
  "shield-check",
  "account",
  "currency-usd",
  "clock",
  "clock",
  "clock",
];
const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;
const MONTH_DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
const DAY_COLUMNS = 7;
const DAY_GAP = 8;
const DAY_ROWS = Math.ceil(MONTH_DAYS.length / DAY_COLUMNS);
const TRANSITION = {
  duration: 320,
  easing: Easing.bezier(0.22, 1, 0.36, 1),
  reduceMotion: ReduceMotion.System,
};
const ACTION_EASING = Easing.bezier(0.23, 1, 0.32, 1);
const ACTION_LAYOUT_TRANSITION = LinearTransition.duration(220)
  .easing(ACTION_EASING)
  .reduceMotion(ReduceMotion.System);
const BACK_ENTERING = FadeInLeft.duration(220)
  .easing(ACTION_EASING)
  .reduceMotion(ReduceMotion.System);
const BACK_EXITING = FadeOutLeft.duration(180)
  .easing(ACTION_EASING)
  .reduceMotion(ReduceMotion.System);
const SETUP_LANGUAGES = LANGUAGE_OPTIONS.filter((option) => option.isAvailable);

export function OnboardingScreen({
  onBusyChange,
}: {
  onBusyChange: (busy: boolean) => void;
}) {
  const { document, loadFullDocument, updateDocument, replaceDocument } =
    useLocalData();
  const {
    language: activeLanguage,
    isRTL,
    setPreviewLanguage,
  } = useAppLocalization();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useAppThemeColors();
  const { width: windowWidth } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [leavingStep, setLeavingStep] = useState<number | null>(null);
  const [demo, setDemo] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(activeLanguage);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState<CurrencyOption | null>(null);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [dateFormat, setDateFormat] = useState<AppDateFormat>("DD/MM/YYYY");
  const [monthStartDay, setMonthStartDay] = useState(1);
  const [weekStartDay, setWeekStartDay] = useState(0);
  const [backupAccepted, setBackupAccepted] = useState(false);
  const [responsibilityAccepted, setResponsibilityAccepted] = useState(false);
  const [dayArea, setDayArea] = useState({ height: 0, width: 0 });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const enterOffset = useSharedValue(0);
  const enteringStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: enterOffset.value }],
  }));
  const key = STEPS[step];
  const contentBottom = 104 + insets.bottom;
  const disabled =
    busy ||
    (key === "control" && (!backupAccepted || !responsibilityAccepted)) ||
    (key === "name" && !name.trim()) ||
    (key === "currency" && !currency);

  useEffect(() => () => setPreviewLanguage(null), [setPreviewLanguage]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (busy) return true;
        if (currencyOpen) {
          setCurrencyOpen(false);
          return true;
        }
        if (step > 0) {
          goToStep(step - 1, -1);
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  });

  // The entering step slides in over the step that stays in place: from the
  // trailing edge when moving forward, from the leading edge when going back.
  function goToStep(target: number, direction: 1 | -1) {
    if (target < 0 || target >= STEPS.length || target === step) return;
    Keyboard.dismiss();
    setLeavingStep(step);
    setStep(target);
    enterOffset.value = (isRTL ? -1 : 1) * direction * windowWidth;
    enterOffset.value = withTiming(0, TRANSITION, (finished) => {
      if (finished) runOnJS(setLeavingStep)(null);
    });
  }

  function markBusy(value: boolean) {
    busyRef.current = value;
    setBusy(value);
    onBusyChange(value);
  }
  function fail(error: unknown) {
    AppAlert.alert(
      t("onboarding.failed"),
      error instanceof Error ? error.message : t("onboarding.retry"),
    );
  }

  async function restore() {
    if (busyRef.current) return;
    markBusy(true);
    try {
      const imported = await pickAndImportBackup(document);
      if (!imported) return;
      if (imported.format === "csv")
        throw new Error(t("onboarding.fullBackupOnly"));
      if (getSetupStatus(imported.document) !== "ready")
        throw new Error(t("onboarding.missingProfile"));
      const confirmed = await new Promise<boolean>((resolve) =>
        AppAlert.alert(
          t("backup.restoreTitle"),
          t("backup.restoreDescription"),
          [
            {
              text: t("backup.cancel"),
              style: "cancel",
              onPress: () => resolve(false),
            },
            {
              text: t("backup.restore"),
              style: "destructive",
              onPress: () => resolve(true),
            },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        ),
      );
      if (!confirmed) return;
      // Roll back to the canonical document, never the windowed UI copy.
      const previous = cloneBackupDocument(await loadFullDocument());
      let committed = false;
      try {
        stageAttachments(imported.attachments ?? []);
        const next = withBaseCategories(imported.document);
        next._local.dataMode = "restored";
        await replaceDocument(next);
        committed = true;
        commitStagedAttachments();
        haptics.commit();
      } catch (error) {
        discardStagedAttachments();
        if (committed) await replaceDocument(previous);
        throw error;
      }
    } catch (error) {
      fail(error);
    } finally {
      markBusy(false);
    }
  }

  async function next() {
    if (disabled || busyRef.current) return;
    Keyboard.dismiss();
    if (step < STEPS.length - 1) {
      goToStep(step + 1, 1);
      return;
    }
    markBusy(true);
    try {
      const uuid = `profile-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      const now = new Date();
      const sample = demo
        ? (await import("@/data/model/demo-backup")).createDemoBackup(
            uuid,
            currency!.code,
            now,
          )
        : undefined;
      await updateDocument((current) =>
        completeSetup(
          current,
          {
            name,
            language,
            currency: currency!.code,
            currencyName: currency!.name,
            currencySymbol: currency!.symbol,
            dateFormat,
            monthStartDay,
            weekStartDay,
            backupAccepted,
            responsibilityAccepted,
          },
          uuid,
          now.toISOString(),
          sample,
        ),
      );
      haptics.commit();
    } catch (error) {
      fail(error);
    } finally {
      markBusy(false);
    }
  }

  function choice(
    label: string,
    selected: boolean,
    onPress: () => void,
    detail?: string,
    checkbox = false,
  ) {
    return (
      <Pressable
        key={label}
        accessibilityRole={checkbox ? "checkbox" : "radio"}
        accessibilityState={{ checked: selected, disabled: busy }}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          styles.tableRow,
          {
            backgroundColor: selected
              ? colorWithAlpha(theme.accentSolid, theme.isDark ? 0.14 : 0.06)
              : pressed
                ? theme.surfaceSecondary
                : theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="bodyMedium">{label}</Text>
          {detail && (
            <Text tone="secondary" variant="monoSm">
              {detail}
            </Text>
          )}
        </View>
        <CheckRing checked={selected} />
      </Pressable>
    );
  }

  /** Radio and checkbox rows share one Clerk card. */
  function choiceTable(rows: ReactNode) {
    return (
      <View
        style={[
          styles.table,
          elevation("card", theme.isDark),
          { backgroundColor: theme.surface },
        ]}
      >
        <View style={styles.tableClip}>{rows}</View>
      </View>
    );
  }

  function option(
    icon: FilledIconName,
    label: string,
    onPress: () => void | Promise<void>,
    detail?: string,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          styles.table,
          elevation("card", theme.isDark),
          {
            backgroundColor: pressed ? theme.surfaceSecondary : theme.surface,
          },
        ]}
      >
        <Keycap icon={icon} size={40} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="cardTitle">{label}</Text>
          {detail && (
            <Text tone="secondary" variant="caption">
              {detail}
            </Text>
          )}
        </View>
        <FilledIcon name="chevron-right" color={theme.muted} size={17} />
      </Pressable>
    );
  }

  function monthDayGrid() {
    const byWidth =
      dayArea.width > 0
        ? (dayArea.width - DAY_GAP * (DAY_COLUMNS - 1)) / DAY_COLUMNS
        : 44;
    const byHeight =
      dayArea.height > 0
        ? (dayArea.height - DAY_GAP * (DAY_ROWS - 1)) / DAY_ROWS
        : 44;
    const size = Math.round(Math.max(26, Math.min(46, byWidth, byHeight)));
    return (
      <View
        className="flex-1 justify-center"
        onLayout={({ nativeEvent }) => {
          const { height, width } = nativeEvent.layout;
          setDayArea((current) =>
            Math.abs(current.height - height) < 1 &&
            Math.abs(current.width - width) < 1
              ? current
              : { height, width },
          );
        }}
      >
        <View
          style={[
            styles.dayGrid,
            { width: size * DAY_COLUMNS + DAY_GAP * (DAY_COLUMNS - 1) },
          ]}
        >
          {MONTH_DAYS.map((day) => {
            const selected = day === monthStartDay;
            return (
              <Pressable
                key={day}
                accessibilityRole="radio"
                accessibilityLabel={String(day)}
                accessibilityState={{ checked: selected, disabled: busy }}
                disabled={busy}
                onPress={() => setMonthStartDay(day)}
                style={[
                  styles.day,
                  {
                    backgroundColor: selected
                      ? theme.accentSolid
                      : theme.surface,
                    borderColor: selected ? theme.accentSolid : theme.border,
                    borderRadius: Math.round(size * 0.24),
                    height: size,
                    width: size,
                  },
                ]}
              >
                <Text
                  className="font-medium"
                  style={{
                    color: selected ? "#ffffff" : theme.foreground,
                    fontSize: Math.max(12, Math.round(size * 0.34)),
                    fontVariant: ["tabular-nums"],
                    textAlign: "center",
                  }}
                >
                  {day}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  function stepIntro(index: number) {
    const stepKey = STEPS[index];
    return (
      <View className="items-center gap-2 px-2">
        <View className="pb-2">
          <Keycap
            icon={ICONS[index]}
            iconSize={26}
            size={58}
            tone={theme.accent}
          />
        </View>
        <Text
          accessibilityRole="header"
          className="text-center"
          variant="title"
        >
          {t(`onboarding.${stepKey}`)}
        </Text>
        <Text
          className="text-center"
          tone="secondary"
          variant={stepKey === "month" ? "caption" : "body"}
        >
          {t(`onboarding.${stepKey}Description`)}
        </Text>
      </View>
    );
  }

  function stepControls(index: number) {
    const stepKey = STEPS[index];
    if (stepKey === "welcome")
      return (
        <>
          {option("database-import", t("onboarding.restore"), restore)}
          {option(
            "experiment",
            t("onboarding.demo"),
            () => {
              setDemo(true);
              goToStep(2, 1);
            },
            t("onboarding.demoDescription"),
          )}
        </>
      );
    if (stepKey === "language")
      return choiceTable(
        <>
          {SETUP_LANGUAGES.map((languageOption) =>
            choice(
              languageOption.nativeName,
              languageOption.code === language,
              () => {
                setLanguage(languageOption.code);
                setPreviewLanguage(languageOption.code);
              },
            ),
          )}
        </>,
      );
    if (stepKey === "control")
      return choiceTable(
        <>
          {choice(
            t("onboarding.backupConsent"),
            backupAccepted,
            () => setBackupAccepted(!backupAccepted),
            undefined,
            true,
          )}
          {choice(
            t("onboarding.responsibilityConsent"),
            responsibilityAccepted,
            () => setResponsibilityAccepted(!responsibilityAccepted),
            undefined,
            true,
          )}
        </>,
      );
    if (stepKey === "name") {
      const nameInput = (
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={80}
          editable={!busy}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
          onSubmitEditing={() => {
            void next();
          }}
          accessibilityLabel={t("onboarding.namePlaceholder")}
          placeholder={t("onboarding.namePlaceholder")}
          placeholderTextColor={theme.muted}
          className={
            Platform.OS === "ios"
              ? "font-sans text-foreground"
              : "font-sans text-base text-foreground"
          }
          style={[
            Platform.OS === "ios" ? styles.nameInputIOS : styles.field,
            {
              backgroundColor:
                Platform.OS === "ios" ? "transparent" : theme.fieldBackground,
              borderColor: theme.fieldBorder,
              textAlign: isRTL ? "right" : "left",
            },
          ]}
        />
      );
      return Platform.OS === "ios" ? (
        <View
          style={[
            styles.field,
            {
              backgroundColor: theme.fieldBackground,
              borderColor: theme.fieldBorder,
            },
          ]}
        >
          {nameInput}
        </View>
      ) : (
        nameInput
      );
    }
    if (stepKey === "currency")
      return option(
        "currency-usd",
        currency?.name ?? t("onboarding.selectCurrency"),
        () => setCurrencyOpen(true),
        currency?.code,
      );
    if (stepKey === "date")
      return choiceTable(
        DATE_FORMATS.map((format) =>
          choice(
            format,
            format === dateFormat,
            () => setDateFormat(format),
            formatAppDate(new Date(2026, 8, 14), format),
          ),
        ),
      );
    if (stepKey === "week")
      return choiceTable(
        WEEKDAYS.map((day, dayIndex) =>
          choice(t(`onboarding.${day}`), weekStartDay === dayIndex, () =>
            setWeekStartDay(dayIndex),
          ),
        ),
      );
    return null;
  }

  function renderStep(index: number) {
    // The day picker must stay fully visible, so that step never scrolls.
    if (STEPS[index] === "month")
      return (
        <View
          className="gap-3"
          style={[
            styles.staticStep,
            { paddingTop: insets.top + 63, paddingBottom: contentBottom },
          ]}
        >
          <HeaderDots />
          {stepIntro(index)}
          {monthDayGrid()}
        </View>
      );
    return (
      <>
      <HeaderDots />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 63, paddingBottom: contentBottom },
        ]}
      >
        {stepIntro(index)}
        <View className="gap-2.5">{stepControls(index)}</View>
      </ScrollView>
      </>
    );
  }

  const primary = primaryFill(theme);
  const actionLabel = t(
    key === "welcome"
      ? "onboarding.fresh"
      : key === "control"
        ? "onboarding.agree"
        : key === "week"
          ? "onboarding.finish"
          : "onboarding.continue",
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.screen}
      >
        <View style={styles.screen}>
          <View
            style={{
              position: "absolute",
              top: insets.top,
              left: 0,
              right: 0,
              zIndex: 20,
            }}
          >
            <View style={styles.header}>
              <Text
                accessibilityLiveRegion="polite"
                tone="secondary"
                variant="overline"
              >
                {t("onboarding.progress", {
                  current: step + 1,
                  total: STEPS.length,
                })}
              </Text>
              <View style={styles.languageIndicator}>
                <CodePill>{language.toUpperCase()}</CodePill>
              </View>
            </View>
            <View
              style={[
                styles.track,
                { backgroundColor: theme.surfaceTertiary },
              ]}
            >
              <View
                style={{
                  borderRadius: 999,
                  backgroundColor: theme.accentSolid,
                  height: "100%",
                  width: `${((step + 1) / STEPS.length) * 100}%`,
                }}
              />
            </View>
          </View>
          <View style={styles.stage}>
            {leavingStep !== null && leavingStep !== step && (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                {renderStep(leavingStep)}
              </View>
            )}
            <Animated.View
              key={step}
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: theme.background },
                enteringStyle,
              ]}
            >
              {renderStep(step)}
            </Animated.View>
          </View>
          <TopSafeAreaGradient />
          <BottomSafeAreaGradient />
          <Animated.View
            pointerEvents="box-none"
            style={[styles.actionDock, { bottom: Math.max(insets.bottom, 10) }]}
          >
            {step > 0 && (
              <Animated.View
                entering={BACK_ENTERING}
                exiting={BACK_EXITING}
                layout={ACTION_LAYOUT_TRANSITION}
                style={styles.actionSlot}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("onboarding.back")}
                  disabled={busy}
                  onPress={() => goToStep(step - 1, -1)}
                  style={({ pressed }) => [
                    styles.action,
                    elevation("secondary", theme.isDark),
                    { backgroundColor: theme.isDark ? "#2f3038" : "#ffffff" },
                    pressed && styles.pressed,
                    busy && styles.disabled,
                  ]}
                >
                  <FilledIcon
                    name="arrow-left"
                    color={theme.foreground}
                    size={18}
                  />
                  <Text
                    numberOfLines={1}
                    style={styles.actionLabel}
                    variant="button"
                  >
                    {t("onboarding.back")}
                  </Text>
                </Pressable>
              </Animated.View>
            )}
            <Animated.View
              layout={ACTION_LAYOUT_TRANSITION}
              style={styles.actionSlot}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={actionLabel}
                accessibilityState={{ busy, disabled }}
                disabled={disabled}
                onPress={() => {
                  if (key === "welcome") setDemo(false);
                  void next();
                }}
                style={({ pressed }) => [
                  styles.action,
                  primary.style,
                  pressed && styles.pressed,
                  disabled && styles.disabled,
                ]}
              >
                <View style={styles.actionFill}>
                  <BevelFill stops={primary.stops} />
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.actionLabel, { color: "#ffffff" }]}
                  variant="button"
                >
                  {actionLabel}
                </Text>
                <FilledIcon
                  name={key === "week" ? "check" : "chevron-right"}
                  size={17}
                  color="#ffffff"
                  weight={600}
                />
              </Pressable>
            </Animated.View>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
      <CurrencySelectorSheet
        currencies={currencies}
        isOpen={currencyOpen}
        selectedCode={currency?.code ?? ""}
        onOpenChange={setCurrencyOpen}
        onSelect={setCurrency}
      />
      {busy && (
        <View
          accessibilityViewIsModal
          className="absolute inset-0 items-center justify-center gap-5 bg-background/95 px-8"
        >
          <ActivityIndicator size="large" color={theme.accent} />
          <Text
            accessibilityLiveRegion="polite"
            className="text-center"
            variant="heading"
          >
            {t("onboarding.saving")}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    height: 48,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  languageIndicator: { position: "absolute", right: 16 },
  track: {
    borderRadius: 999,
    height: 4,
    marginHorizontal: 20,
    overflow: "hidden",
  },
  stage: { flex: 1, overflow: "hidden" },
  scrollContent: {
    flexGrow: 1,
    gap: 18,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  staticStep: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  table: { borderCurve: "continuous", borderRadius: 16 },
  tableClip: { borderRadius: 16, overflow: "hidden" },
  tableRow: { borderBottomWidth: StyleSheet.hairlineWidth },
  field: {
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  nameInputIOS: {
    alignSelf: "center",
    flex: 1,
    // Let UITextField use the font's natural line metrics. Tailwind's text-base
    // also sets a 24px line height, which offsets the single-line iOS baseline.
    fontSize: 16,
    margin: 0,
    padding: 0,
  },
  dayGrid: {
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: DAY_GAP,
  },
  day: {
    alignItems: "center",
    borderWidth: 1,
    justifyContent: "center",
  },
  actionDock: {
    flexDirection: "row",
    gap: 8,
    left: 0,
    paddingHorizontal: 12,
    position: "absolute",
    right: 0,
    zIndex: 20,
  },
  action: {
    alignItems: "center",
    borderRadius: 10,
    flexDirection: "row",
    gap: 8,
    height: 50,
    justifyContent: "center",
  },
  actionFill: {
    borderRadius: 10,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    position: "absolute",
    right: 0,
    top: 0,
  },
  actionLabel: { flexShrink: 1, fontSize: 15.5, lineHeight: 20 },
  actionSlot: { flex: 1 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.5 },
});
