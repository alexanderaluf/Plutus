import { useAppDate } from "@/shared/lib/use-app-date";
import { haptics } from "@/shared/lib/haptics";
import { useLocalData } from "@/data/local-data-provider";
import { references } from "@/data/model/category-record";
import {
  MAX_INSTALLMENTS,
  QUICK_INSTALLMENT_COUNTS,
  installmentAmounts,
} from "@/data/model/installment-plan";
import {
  RECURRING_PERIODS,
  occurrenceDate,
  saveRecurring,
  wallTime,
  type RecurringDraft,
} from "@/data/model/recurring-record";
import { requestRecurringReminderPermission } from "@/data/recurring/recurring-reminders";
import {
  selectAccounts,
  selectCategories,
  selectRecurringRelations,
  selectRecurrings,
} from "@/data/selectors/document-selectors";
import { BudgetColorPicker } from "@/features/budgets/components/budget-color-picker";
import { CurrencySelectorSheet } from "@/features/profile/components/currency-selector-sheet";
import { currencies } from "@/features/profile/data/currencies-data";
import { useProfiles } from "@/features/profile/profile-provider";
import {
  TransactionAccountCard,
  TransactionCategoryCard,
} from "@/features/transactions/components/transaction-flow-section";
import { TransactionOptionPickerSheet } from "@/features/transactions/components/transaction-option-picker-sheet";
import type { TransactionOption } from "@/features/transactions/components/transaction-selection-section";
import {
  fallbackTransactionName,
  formatTransactionTime,
  getTransactionTypeTone,
  getTransactionTypeVisual,
  orderAccountsForPicker,
  rankRootCategories,
} from "@/features/transactions/transaction-form-helpers";
import { useAppLocalization } from "@/localization/localization-provider";
import { useCurrencyFormat } from "@/shared/lib/use-currency-format";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { DateTimePopover } from "@/shared/ui/date-time-popover";
import {
  choicePillStyle,
  EditorHero,
  IconTileButton,
} from "@/shared/ui/clerk/editor";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";
import {
  CONTINUOUS,
  FieldInput,
  FormCard,
  FormDivider,
  FormHelp,
  FormLabel,
  SwitchRow,
  TABULAR,
} from "@/shared/ui/form-ui";
import { IconPicker } from "@/shared/ui/icon-picker";
import { RecordIcon } from "@/shared/ui/record-icon";
import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { uuid } from "expo";
import { useCalendars } from "expo-localization";
import { useRouter } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import {
  RecurringAction,
  RecurringEditorShell,
} from "./components/recurring-ui";
import {
  REMINDER_OPTIONS,
  createInitialRecurringDraft,
  withCategoryLook,
} from "./lib/recurring-form-helpers";

type Relation = "budget" | "label" | "place" | "person";

export function RecurringEditorScreen({ editId }: { editId?: string }) {
  const { document, updateDocument, reconcileRecurringPayments } =
      useLocalData(),
    { activeProfile } = useProfiles(),
    router = useRouter(),
    c = useAppThemeColors(),
    { t, i18n } = useTranslation();
  const { direction } = useAppLocalization();
  const calendars = useCalendars();
  const { formatDate } = useAppDate();
  const existing = editId
    ? selectRecurrings(document).find((r) => r.id === editId)
    : null;
  const accounts = selectAccounts(document),
    categories = selectCategories(document);
  const [draft, setDraft] = useState<RecurringDraft>(
    () =>
      existing?.draft ??
      createInitialRecurringDraft(accounts, activeProfile.currencyCode),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [sheet, setSheet] = useState<"currency" | "icon" | null>(null);
  const [relationSheet, setRelationSheet] = useState<Relation | null>(null);
  const [datePicker, setDatePicker] = useState<"start" | "time" | "end" | null>(
    null,
  );
  const saving = useRef(false);
  const [recurringId] = useState(() => editId ?? uuid.v4());
  // The category lends its look until the person picks an icon or colour.
  const lookChosen = useRef(!!editId);
  const selectedCategory = categories.find((item) => item.id === draft.category);
  const fallbackName = fallbackTransactionName({
    type: draft.type,
    categoryName: selectedCategory?.name,
  });
  const namedDraft: RecurringDraft = {
    ...draft,
    name: draft.name.trim() || fallbackName,
  };
  // Ready exactly when the record's own save rules would accept it.
  const isReady = (() => {
    try {
      saveRecurring(
        document,
        namedDraft,
        recurringId,
        activeProfile.id,
        "",
        !!editId,
      );
      return true;
    } catch {
      return false;
    }
  })();
  const relationOptions: Record<Relation, TransactionOption[]> = {
    budget: selectRecurringRelations(document, "budgets"),
    label: selectRecurringRelations(document, "labels"),
    place: selectRecurringRelations(document, "places"),
    person: selectRecurringRelations(document, "peoples"),
  };
  const relationIcons: Record<Relation, FilledIconName> = {
    budget: "piggy-bank",
    label: "tag",
    place: "map-marker",
    person: "account",
  };
  const startAt = new Date(draft.startAt);
  const typeTone = getTransactionTypeTone(draft.type, c);
  // An installment plan is typed as its total price and split per month.
  const isPlan = draft.installmentCount !== null;
  // Payments already recorded on this schedule count as paid installments,
  // unless a new start or frequency begins a revised schedule.
  const paidSoFar =
    existing &&
    existing.record.startAt === draft.startAt &&
    existing.record.period === (isPlan ? "Monthly" : draft.period)
      ? Math.max(0, Number(existing.record.nextIndex ?? 0) || 0)
      : 0;
  const lastInstallmentCount = useRef(
    draft.installmentCount ?? Math.max(10, paidSoFar + 1),
  );
  const payerIsCard =
    document.accounts.find((item) => references(item, draft.account))
      ?.accountType === "card";
  const amountText = isPlan ? draft.installmentTotal : draft.amount;
  const parsedAmount = Number(amountText.replace(",", "."));
  const hasAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const color = /^#[a-f\d]{6}$/i.test(draft.color) ? draft.color : "#70d2eb";
  const currency = currencies.find((item) => item.code === draft.currencyCode);

  function update(next: (current: RecurringDraft) => RecurringDraft) {
    setDraft(next);
    setError("");
  }
  const change = <K extends keyof RecurringDraft>(
    key: K,
    value: RecurringDraft[K],
  ) => update((current) => ({ ...current, [key]: value }));
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/recurring");
  function updateDateTime(
    mode: Exclude<typeof datePicker, null>,
    selected: Date,
  ) {
    const field = mode === "end" ? "endAt" : "startAt";
    const current = new Date(
      mode === "end" ? (draft.endAt ?? draft.startAt) : draft.startAt,
    );
    const next = new Date(current);
    if (mode === "time") {
      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    } else {
      next.setFullYear(
        selected.getFullYear(),
        selected.getMonth(),
        selected.getDate(),
      );
    }
    change(field, next.toISOString());
    if (Platform.OS === "android") setDatePicker(null);
  }
  function setInstallments(on: boolean) {
    update((current) =>
      on
        ? {
            ...current,
            installmentCount: lastInstallmentCount.current,
            // An existing schedule holds one payment's amount, so its price is
            // that payment times the installments; a new one holds the price.
            installmentTotal:
              existing && !existing.installment && current.amount
                ? String(
                    Math.round(
                      Number(current.amount.replace(",", ".")) *
                        lastInstallmentCount.current *
                        100,
                    ) / 100,
                  )
                : current.amount,
            period: "Monthly",
            endAt: null,
            // Card issuers charge each installment on its own.
            automatic: true,
          }
        : {
            ...current,
            installmentCount: null,
            amount: existing?.installment
              ? String(existing.installment.regular)
              : current.installmentTotal,
            holdsCredit: false,
          },
    );
  }
  function setInstallmentCount(count: number) {
    const next = Math.min(
      MAX_INSTALLMENTS,
      Math.max(1, paidSoFar, Math.round(count)),
    );
    lastInstallmentCount.current = next;
    change("installmentCount", next);
  }
  function chooseReminder(days: (typeof REMINDER_OPTIONS)[number]) {
    void (async () => {
      try {
        if (days !== null) await requestRecurringReminderPermission();
        change("reminderDays", days);
      } catch (reason) {
        setError(
          reason instanceof Error ? reason.message : t("recurring.error"),
        );
      }
    })();
  }
  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    Keyboard.dismiss();
    try {
      await updateDocument((current) =>
        saveRecurring(
          current,
          namedDraft,
          recurringId,
          activeProfile.id,
          new Date().toISOString(),
          !!editId,
        ),
      );
      haptics.commit();
      // Catch-up is awaited by its provider and reports errors without undoing the saved schedule.
      await reconcileRecurringPayments().catch(() => undefined);
      back();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("recurring.error"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const reminderLabel = (days: number | null) =>
    t(
      days === null
        ? "recurring.noReminder"
        : days === 0
          ? "recurring.reminderAt"
          : "recurring.reminderBefore",
      { count: days ?? 0 },
    );
  const androidDateTimePicker =
    Platform.OS === "android" && datePicker ? (
      <DateTimePicker
        accentColor={c.accent}
        display="default"
        mode={datePicker === "time" ? "time" : "date"}
        is24Hour={calendars[0]?.uses24hourClock !== false}
        presentation="dialog"
        value={
          new Date(
            datePicker === "end"
              ? (draft.endAt ?? draft.startAt)
              : draft.startAt,
          )
        }
        onValueChange={(_, value) => updateDateTime(datePicker, value)}
        onDismiss={() => setDatePicker(null)}
      />
    ) : null;
  const activeRelation = relationSheet
    ? {
        title: t(`recurring.${relationSheet}`),
        options: relationOptions[relationSheet],
        selectedId: draft[relationSheet],
      }
    : null;

  return (
    <>
      <RecurringEditorShell
        title={t(editId ? "recurring.edit" : "recurring.create")}
        value={draft.type}
        options={[
          { label: t("recurring.expense"), value: 0 },
          { label: t("recurring.income"), value: 1 },
        ]}
        busy={busy}
        onChange={(value) => {
          update((d) =>
            value === 1 && d.installmentCount !== null
              ? {
                  ...d,
                  type: 1,
                  category: "",
                  installmentCount: null,
                  amount: d.installmentTotal,
                  holdsCredit: false,
                }
              : { ...d, type: value === 1 ? 1 : 0, category: "" },
          );
        }}
        onBack={back}
        bottomOverlay={
          <RecurringAction
            label={t(
              busy
                ? "recurring.processing"
                : editId
                  ? "recurring.update"
                  : "recurring.save",
            )}
            busy={busy || (!!editId && !existing)}
            ready={isReady}
            icon={editId ? "save" : "event-repeat"}
            error={error}
            onPress={save}
          />
        }
      >
        {!!editId && !existing ? (
          <Text className="text-danger">{t("recurring.missing")}</Text>
        ) : (
          <View className="-mt-2 gap-3">
            {/* Hero: what repeats, and how much. */}
            <EditorHero>
              <View className="flex-row items-center gap-4">
                <IconTileButton
                  accessibilityLabel={t("recurring.icon")}
                  color={color}
                  icon={draft.icon}
                  iconPath={draft.iconPath}
                  onPress={() => setSheet("icon")}
                />
                <View className="min-w-0 flex-1 gap-1.5">
                  <FormLabel>{t("recurring.name")}</FormLabel>
                  <FieldInput
                    accessibilityLabel={t("recurring.name")}
                    placeholder={fallbackName || t("recurring.name")}
                    value={draft.name}
                    maxLength={100}
                    onChangeText={(v) => change("name", v)}
                    style={styles.nameInput}
                  />
                </View>
              </View>
              <FormDivider />
              <View className="gap-1">
                <FormLabel>
                  {isPlan
                    ? t("recurring.installments.total")
                    : t("recurring.amount")}
                </FormLabel>
                <View className="flex-row items-center gap-2">
                  <Text
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                    style={[styles.sign, { color: typeTone }]}
                  >
                    {getTransactionTypeVisual(draft.type).symbol}
                  </Text>
                  <TextInput
                    accessibilityLabel={
                      isPlan
                        ? t("recurring.installments.total")
                        : t("recurring.amount")
                    }
                    placeholder="0.00"
                    placeholderTextColor={colorWithAlpha(c.foreground, 0.2)}
                    selectionColor={typeTone}
                    keyboardType="decimal-pad"
                    value={amountText}
                    onChangeText={(v) =>
                      change(isPlan ? "installmentTotal" : "amount", v)
                    }
                    style={[
                      styles.amount,
                      TABULAR,
                      {
                        color: hasAmount ? c.foreground : c.muted,
                        direction,
                        textAlign: direction === "rtl" ? "right" : "left",
                        writingDirection: direction,
                      },
                    ]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t("recurring.currency")}: ${draft.currencyCode}`}
                    onPress={() => {
                      Keyboard.dismiss();
                      setSheet("currency");
                    }}
                    className="clerk-key h-10 flex-row items-center gap-1.5 px-3"
                    style={({ pressed }) => ({
                      opacity: pressed ? 0.72 : 1,
                    })}
                  >
                    <Text className="font-manrope-semibold text-[15px] text-foreground">
                      {currency?.symbol ?? draft.currencyCode}
                    </Text>
                    <Text className="font-manrope-medium text-[12px] text-muted">
                      {draft.currencyCode}
                    </Text>
                    <FilledIcon
                      name="chevron-down"
                      size={15}
                      tone="muted"
                    />
                  </Pressable>
                </View>
                {draft.currencyCode !== activeProfile.currencyCode && (
                  <FormHelp>
                    {t("recurring.currencyHint", {
                      currency: activeProfile.currencyCode,
                    })}
                  </FormHelp>
                )}
              </View>
            </EditorHero>

            {/* Same cards and behaviour as a single transaction. */}
            <TransactionCategoryCard
              categories={categories}
              disabled={busy}
              rootCategories={rankRootCategories(
                document,
                categories,
                draft.type,
              )}
              selectedCategoryId={draft.category}
              type={draft.type}
              onAddCategory={() =>
                router.push({
                  pathname: "/categories/create",
                  params: { type: String(draft.type) },
                })
              }
              onSelectCategory={(value) =>
                update((current) =>
                  withCategoryLook(
                    { ...current, category: value },
                    categories.find((item) => item.id === value),
                    lookChosen.current,
                  ),
                )
              }
            />
            <TransactionAccountCard
              accounts={orderAccountsForPicker(accounts)}
              destinationAccountId=""
              disabled={busy}
              selectedAccountId={draft.account}
              type={draft.type}
              onAddAccount={() => router.push("/accounts/create")}
              onSelectAccount={(value) => change("account", value)}
              onSelectDestinationAccount={() => undefined}
              onSwapAccounts={() => undefined}
            />

            {draft.type === 0 ? (
              <InstallmentsCard
                draft={draft}
                busy={busy}
                paidSoFar={paidSoFar}
                payerIsCard={payerIsCard}
                onToggle={setInstallments}
                onCount={setInstallmentCount}
                onHoldsCredit={(value) => change("holdsCredit", value)}
              />
            ) : null}

            <FormCard title={t("recurring.period")} icon="event-repeat">
              {isPlan ? null : (
                <View style={styles.wrap}>
                  {RECURRING_PERIODS.map((period) => (
                    <Pill
                      key={period}
                      selected={draft.period === period}
                      label={t(`recurring.periods.${period}`)}
                      onPress={() => change("period", period)}
                    />
                  ))}
                </View>
              )}
              <View className="flex-row gap-2">
                {(["start", "time"] as const).map((key) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={`${t(`recurring.${key}`)}, ${
                      key === "start"
                        ? formatDate(startAt)
                        : formatTransactionTime(
                            startAt,
                            i18n.resolvedLanguage,
                            calendars[0]?.uses24hourClock,
                          )
                    }`}
                    onPress={() => {
                      Keyboard.dismiss();
                      setDatePicker(key);
                    }}
                    className="min-h-16 flex-1 justify-center gap-1 rounded-xl border border-border px-3.5 py-2.5"
                    style={({ pressed }) => ({
                      backgroundColor: c.surfaceSecondary,
                      opacity: pressed ? 0.72 : 1,
                      ...CONTINUOUS,
                    })}
                  >
                    <View className="flex-row items-center gap-1.5">
                      <FilledIcon
                        name={key === "start" ? "calendar" : "clock"}
                        size={14}
                        tone="muted"
                      />
                      <Text className="font-manrope-medium text-[12px] text-muted">
                        {t(`recurring.${key}`)}
                      </Text>
                    </View>
                    <Text
                      variant="cardTitle"
                      style={TABULAR}
                    >
                      {key === "start"
                        ? formatDate(startAt)
                        : formatTransactionTime(
                            startAt,
                            i18n.resolvedLanguage,
                            calendars[0]?.uses24hourClock,
                          )}
                    </Text>
                    <DateTimePopover
                      accentColor={c.accent}
                      isDark={c.isDark}
                      isPresented={datePicker === key}
                      mode={key === "time" ? "time" : "date"}
                      title={t(`recurring.${key}`)}
                      value={startAt}
                      onDismiss={() => {
                        if (datePicker === key) setDatePicker(null);
                      }}
                      onValueChange={(value) => updateDateTime(key, value)}
                    />
                  </Pressable>
                ))}
              </View>
              {isPlan ? null : (
                <View className="gap-2">
                  <FormLabel>{t("recurring.end")}</FormLabel>
                  <View style={styles.wrap}>
                    <Pill
                      selected={!draft.endAt}
                      label={t("recurring.noEnd")}
                      onPress={() => change("endAt", null)}
                    />
                    <Pill
                      selected={!!draft.endAt}
                      label={
                        draft.endAt
                          ? formatDate(new Date(draft.endAt))
                          : t("recurring.end")
                      }
                      icon="calendar"
                      onPress={() => {
                        Keyboard.dismiss();
                        setDatePicker("end");
                      }}
                    >
                      <DateTimePopover
                        accentColor={c.accent}
                        isDark={c.isDark}
                        isPresented={datePicker === "end"}
                        mode="date"
                        title={t("recurring.end")}
                        value={new Date(draft.endAt ?? draft.startAt)}
                        onDismiss={() => {
                          if (datePicker === "end") setDatePicker(null);
                        }}
                        onValueChange={(value) => updateDateTime("end", value)}
                      />
                    </Pill>
                  </View>
                </View>
              )}
            </FormCard>

            <FormCard>
              <SwitchRow
                icon="history"
                title={t("recurring.automatic")}
                description={t("recurring.automaticHint")}
                value={draft.automatic}
                disabled={busy}
                onChange={(value) => change("automatic", value)}
              />
              <FormDivider />
              <View className="gap-2.5">
                <View className="flex-row items-center gap-2">
                  <FilledIcon name="bell" size={16} tone="muted" />
                  <FormLabel>{t("recurring.reminder")}</FormLabel>
                </View>
                <View style={styles.wrap}>
                  {REMINDER_OPTIONS.map((days) => (
                    <Pill
                      key={String(days)}
                      selected={draft.reminderDays === days}
                      label={reminderLabel(days)}
                      onPress={() => chooseReminder(days)}
                    />
                  ))}
                </View>
              </View>
            </FormCard>

            <FormCard>
              <View style={styles.wrap}>
                {(["budget", "label", "place", "person"] as const)
                  .filter(
                    (key) =>
                      relationOptions[key].length > 0 || Boolean(draft[key]),
                  )
                  .map((key) => {
                    const selected = relationOptions[key].find(
                      (option) => option.id === draft[key],
                    );
                    return (
                      <RelationChip
                        key={key}
                        title={t(`recurring.${key}`)}
                        icon={relationIcons[key]}
                        selected={selected}
                        onOpen={() => {
                          Keyboard.dismiss();
                          setRelationSheet(key);
                        }}
                        onClear={() => change(key, "")}
                      />
                    );
                  })}
              </View>
              <FieldInput
                accessibilityLabel={t("recurring.description")}
                placeholder={t("recurring.description")}
                value={draft.description}
                onChangeText={(v) => change("description", v)}
                multiline
                textAlignVertical="top"
                style={styles.notes}
              />
            </FormCard>

            <FormCard title={t("recurring.colors")} icon="format-paint">
              <BudgetColorPicker
                value={draft.color}
                onChange={(v) => {
                  lookChosen.current = true;
                  change("color", v);
                }}
              />
            </FormCard>

            <View className="px-2">
              <FormHelp>{t("recurring.scheduleHint")}</FormHelp>
            </View>
          </View>
        )}
      </RecurringEditorShell>
      <CurrencySelectorSheet
        currencies={currencies}
        isOpen={sheet === "currency"}
        selectedCode={draft.currencyCode}
        onOpenChange={(open) => !open && setSheet(null)}
        onSelect={(v) => {
          change("currencyCode", v.code);
          setSheet(null);
        }}
      />
      {sheet === "icon" && (
        <IconPicker
          selected={{ name: draft.icon, pathData: draft.iconPath }}
          onSelect={(v) => {
            lookChosen.current = true;
            update((d) => ({
              ...d,
              icon: v.name,
              iconPath: v.pathData ?? null,
            }));
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {activeRelation && relationSheet ? (
        <TransactionOptionPickerSheet
          options={activeRelation.options}
          selectedId={activeRelation.selectedId}
          title={activeRelation.title}
          onDismiss={() => setRelationSheet(null)}
          onSelect={(value) => change(relationSheet, value)}
        />
      ) : null}
      {androidDateTimePicker}
    </>
  );
}

/**
 * Paying a purchase in monthly installments: how many, what each one costs,
 * when the last is charged, and whether the unpaid part holds the card's limit.
 */
function InstallmentsCard({
  draft,
  busy,
  paidSoFar,
  payerIsCard,
  onToggle,
  onCount,
  onHoldsCredit,
}: {
  draft: RecurringDraft;
  busy: boolean;
  /** Payments already recorded or skipped on this schedule; they count as paid. */
  paidSoFar: number;
  payerIsCard: boolean;
  onToggle: (on: boolean) => void;
  onCount: (count: number) => void;
  onHoldsCredit: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const c = useAppThemeColors();
  const { formatDate } = useAppDate();
  const { formatCurrency } = useCurrencyFormat();
  const count = draft.installmentCount;
  const [countText, setCountText] = useState<string | null>(null);
  const total = Number(draft.installmentTotal.replace(",", "."));
  const split =
    count !== null && Number.isFinite(total) && total > 0
      ? installmentAmounts(total, count)
      : null;
  const start = new Date(draft.startAt);
  const last =
    count !== null && Number.isFinite(start.getTime())
      ? occurrenceDate(
          {
            scheduleStart: wallTime(start),
            startAt: draft.startAt,
            period: "Monthly",
          },
          count - 1,
        )
      : null;
  const minCount = Math.max(1, paidSoFar);

  return (
    <FormCard>
      <SwitchRow
        icon="receipt"
        title={t("recurring.installments.toggle")}
        description={t("recurring.installments.toggleHint")}
        value={count !== null}
        disabled={busy}
        onChange={onToggle}
      />
      {count !== null ? (
        <>
          <FormDivider />
          <View className="gap-3">
            <FormLabel>{t("recurring.installments.count")}</FormLabel>
            <View className="flex-row items-center gap-3">
              <StepButton
                glyph="−"
                label={t("recurring.installments.fewer")}
                disabled={busy || count <= minCount}
                onPress={() => onCount(count - 1)}
              />
              <TextInput
                accessibilityLabel={t("recurring.installments.count")}
                keyboardType="number-pad"
                maxLength={2}
                editable={!busy}
                selectTextOnFocus
                value={countText ?? String(count)}
                onChangeText={(value) => {
                  const digits = value.replace(/\D/g, "");
                  setCountText(digits);
                  const parsed = Number(digits);
                  if (digits && parsed >= minCount) onCount(parsed);
                }}
                onBlur={() => setCountText(null)}
                style={[
                  styles.countInput,
                  TABULAR,
                  {
                    color: c.foreground,
                    backgroundColor: c.fieldBackground,
                    borderColor: c.fieldBorder,
                    opacity: busy ? 0.55 : 1,
                  },
                ]}
              />
              <StepButton
                glyph="+"
                label={t("recurring.installments.more")}
                disabled={busy || count >= MAX_INSTALLMENTS}
                onPress={() => onCount(count + 1)}
              />
            </View>
            <View style={styles.wrap}>
              {QUICK_INSTALLMENT_COUNTS.filter(
                (value) => value >= minCount,
              ).map((value) => (
                <Pill
                  key={value}
                  selected={count === value}
                  label={String(value)}
                  onPress={() => {
                    setCountText(null);
                    onCount(value);
                  }}
                />
              ))}
            </View>
            <View
              className="gap-1 rounded-xl border border-border px-3.5 py-3"
              style={{ backgroundColor: c.surfaceSecondary, ...CONTINUOUS }}
            >
              <Text
                variant="cardTitle"
                style={TABULAR}
              >
                {t("recurring.installments.perInstallment", {
                  count,
                  amount: split
                    ? formatCurrency(split.regular, draft.currencyCode)
                    : "—",
                })}
              </Text>
              {paidSoFar > 0 ? (
                <FormHelp>
                  {t("recurring.installments.progress", {
                    paid: Math.min(paidSoFar, count),
                    count,
                  })}
                </FormHelp>
              ) : null}
              {split && paidSoFar === 0 && split.first !== split.regular ? (
                <FormHelp>
                  {t("recurring.installments.firstInstallment", {
                    amount: formatCurrency(split.first, draft.currencyCode),
                  })}
                </FormHelp>
              ) : null}
              {last ? (
                <FormHelp>
                  {t("recurring.installments.lastInstallment", {
                    date: formatDate(last),
                  })}
                </FormHelp>
              ) : null}
            </View>
          </View>
          <FormDivider />
          <SwitchRow
            icon="credit-card-chip"
            title={t("recurring.installments.holdsCredit")}
            description={
              payerIsCard
                ? t("recurring.installments.holdsCreditHint")
                : t("recurring.installments.holdsCreditCardOnly")
            }
            value={payerIsCard && draft.holdsCredit}
            disabled={busy || !payerIsCard}
            onChange={onHoldsCredit}
          />
        </>
      ) : null}
    </FormCard>
  );
}

function StepButton({
  glyph,
  label,
  disabled,
  onPress,
}: {
  glyph: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.step,
        { opacity: disabled ? 0.4 : pressed ? 0.72 : 1 },
      ]}
      className="clerk-key"
    >
      <Text style={[styles.stepGlyph, { color: c.foreground }]}>{glyph}</Text>
    </Pressable>
  );
}

/** A one-tap choice; the chosen one takes an accent ring. */
function Pill({
  selected,
  label,
  icon,
  onPress,
  children,
}: {
  selected: boolean;
  label: string;
  icon?: FilledIconName;
  onPress: () => void;
  children?: ReactNode;
}) {
  const c = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        choicePillStyle(c, selected),
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      {icon ? (
        <FilledIcon
          name={icon}
          size={15}
          color={selected ? c.accent : c.muted}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.pillLabel,
          { color: selected ? c.foreground : c.foregroundSecondary },
        ]}
      >
        {label}
      </Text>
      {children}
    </Pressable>
  );
}

/** Optional links, as on a single transaction: empty chips invite, chosen ones wear their colour. */
function RelationChip({
  title,
  icon,
  selected,
  onOpen,
  onClear,
}: {
  title: string;
  icon: FilledIconName;
  selected: TransactionOption | undefined;
  onOpen: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const c = useAppThemeColors();
  if (!selected)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onOpen}
        style={({ pressed }) => [
          styles.pill,
          choicePillStyle(c, false),
          { borderStyle: "dashed", opacity: pressed ? 0.72 : 1 },
        ]}
      >
        <FilledIcon name={icon} size={15} tone="muted" />
        <Text style={[styles.pillLabel, { color: c.foregroundSecondary }]}>
          {title}
        </Text>
        <FilledIcon name="plus" size={13} tone="muted" />
      </Pressable>
    );
  return (
    <View
      collapsable={false}
      style={[
        styles.pill,
        choicePillStyle(c, true, selected.color),
        { paddingEnd: 8 },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${selected.name}`}
        onPress={onOpen}
        className="flex-row items-center gap-2"
        style={({ pressed }) => ({ flexShrink: 1, opacity: pressed ? 0.72 : 1 })}
      >
        <RecordIcon
          name={selected.icon}
          pathData={selected.iconPath}
          color={selected.color}
          size={15}
        />
        <Text numberOfLines={1} style={[styles.pillLabel, { color: c.foreground }]}>
          {selected.name}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("transactions.selection.deselect", {
          name: selected.name,
        })}
        hitSlop={10}
        onPress={onClear}
        style={({ pressed }) => [
          styles.clear,
          {
            backgroundColor: colorWithAlpha(c.foreground, 0.1),
            opacity: pressed ? 0.6 : 1,
          },
        ]}
      >
        <FilledIcon name="close" size={12} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  nameInput: { fontSize: 16 },
  sign: {
    fontFamily: "Geist_700Bold",
    fontSize: 34,
    lineHeight: 44,
    includeFontPadding: false,
  },
  amount: {
    flex: 1,
    minWidth: 0,
    fontFamily: "Geist_700Bold",
    fontSize: 40,
    lineHeight: 50,
    letterSpacing: -1.4,
    paddingVertical: 0,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  pill: {
    minHeight: 38,
    maxWidth: "100%",
    paddingHorizontal: 13,
    paddingVertical: 4,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  pillLabel: {
    fontFamily: "Geist_500Medium",
    fontSize: 13.5,
    lineHeight: 18,
    flexShrink: 1,
  },
  clear: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginStart: 6,
  },
  step: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  stepGlyph: {
    fontFamily: "Geist_600SemiBold",
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
  },
  countInput: {
    flex: 1,
    minWidth: 0,
    height: 48,
    borderRadius: 10,
    borderCurve: "continuous",
    borderWidth: 1,
    fontFamily: "Geist_700Bold",
    fontSize: 22,
    textAlign: "center",
    paddingVertical: 0,
  },
  notes: {
    height: "auto",
    minHeight: 88,
    paddingVertical: 12,
  },
});
