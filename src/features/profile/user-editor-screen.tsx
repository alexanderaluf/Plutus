import { AppAlert } from "@/shared/ui/app-alert";
import { haptics } from "@/shared/lib/haptics";
import {
  EdgeToEdgeLayout,
  EdgeToEdgeScrollView,
} from "@/shared/ui/edge-to-edge-layout";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActionButton } from "@/shared/ui/clerk/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
} from "react-native";
import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";

import { useLocalData } from "@/data/local-data-provider";
import {
  DATE_FORMATS,
  type AppDateFormat,
} from "@/data/model/backup-document";
import { formatAppDate } from "@/data/model/onboarding";
import { Text } from "@/shared/ui/app-text";
import { CheckRing, ListRow } from "@/shared/ui/clerk/controls";
import { choicePillStyle } from "@/shared/ui/clerk/editor";
import { Hairline, Keycap, TrayCard } from "@/shared/ui/clerk/surfaces";
import { FieldInput, FormCard, FormField } from "@/shared/ui/form-ui";

import { CurrencySelectorSheet } from "./components/currency-selector-sheet";
import { ProfilePhotoPicker } from "./components/profile-photo-picker";
import { ProfileScreenHeader } from "./components/profile-screen-header";
import { currencies, getCurrencyDisplayName } from "./data/currencies-data";
import { getProfileInitials } from "./lib/profile-utils";
import { useProfiles } from "./profile-provider";

const WEEKDAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;
const MONTH_DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
/** Any fixed date works; it only demonstrates the selected format. */
const DATE_SAMPLE = new Date(2026, 8, 14);

function ChoiceChip({
  detail,
  disabled,
  label,
  onPress,
  selected,
  wide,
}: {
  detail?: string;
  disabled?: boolean;
  label: string;
  onPress: () => void;
  selected: boolean;
  wide?: boolean;
}) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={
        wide
          ? "min-h-12 w-full flex-row items-center justify-between gap-3 px-3.5"
          : "size-10 items-center justify-center rounded-[10px]"
      }
      style={
        wide
          ? {
              backgroundColor: selected
                ? colorWithAlpha(theme.accentSolid, theme.isDark ? 0.14 : 0.06)
                : "transparent",
            }
          : choicePillStyle(theme, selected)
      }
    >
      <Text
        className={wide ? "flex-1" : undefined}
        style={{
          color:
            selected || wide ? theme.foreground : theme.foregroundSecondary,
          fontVariant: ["tabular-nums"],
        }}
        variant="bodyMedium"
      >
        {label}
      </Text>
      {detail ? (
        <Text tone="secondary" variant="monoSm">
          {detail}
        </Text>
      ) : null}
      {wide ? <CheckRing checked={selected} /> : null}
    </Pressable>
  );
}

export function UserEditorScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useAppThemeColors();
  const { mode, profileId } = useLocalSearchParams<{
    mode?: "create" | "edit";
    profileId?: string;
  }>();
  const { profiles, createProfile, updateProfile } = useProfiles();
  const profile = profiles.find((item) => item.id === profileId);
  const isEditing = mode !== "create" && Boolean(profile);
  const defaultCurrency =
    currencies.find(
      (currency) => currency.code === profile?.currencyCode.toUpperCase(),
    ) ??
    (profile
      ? {
          code: profile.currencyCode,
          name: profile.currencyName,
          symbol: profile.currencySymbol,
        }
      : undefined);
  const { document, updateDocument } = useLocalData();
  const preferences = document._local;
  const [name, setName] = useState(profile?.name ?? "");
  const [imageUri, setImageUri] = useState(profile?.imageUri);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [isCurrencyOpen, setIsCurrencyOpen] = useState(false);
  const currencyDisplayName = currency
    ? getCurrencyDisplayName(currency, i18n.resolvedLanguage ?? i18n.language)
    : undefined;
  const [isSaving, setIsSaving] = useState(false);
  // App-wide formatting preferences, mirroring the onboarding steps.
  const [dateFormat, setDateFormat] = useState<AppDateFormat>(
    preferences.dateFormat,
  );
  const [monthStartDay, setMonthStartDay] = useState(preferences.monthStartDay);
  const [weekStartDay, setWeekStartDay] = useState(preferences.weekStartDay);
  const canSubmit = name.trim().length > 0 && currency != null;

  async function handleSubmit() {
    if (!canSubmit || !currency || isSaving) return;

    const values = {
      name: name.trim(),
      email:
        profile?.email ??
        `${name
          .trim()
          .toLocaleLowerCase(i18n.resolvedLanguage ?? i18n.language)
          .replace(/\s+/g, ".")}@local.profile`,
      role: profile?.role ?? "Personal",
      imageUri,
      currencyCode: currency.code,
      currencyName: currency.name,
      currencySymbol: currency.symbol,
    };

    setIsSaving(true);
    try {
      if (isEditing && profile) {
        await updateProfile(profile.id, values);
      } else {
        await createProfile(values);
      }
      const isActiveProfile =
        !isEditing || profile?.id === document._local.selectedProfileId;
      await updateDocument((current) => ({
        ...current,
        _local: {
          ...current._local,
          dateFormat,
          monthStartDay,
          weekStartDay,
          // Only a fallback for records without their own currency, so keep it
          // aligned with whichever profile is actually active.
          mainCurrency: isActiveProfile
            ? currency.code.toUpperCase()
            : current._local.mainCurrency,
        },
      }));
      haptics.commit();
      router.back();
    } catch {
      AppAlert.alert(
        t("profile.editor.saveErrorTitle"),
        t("profile.editor.saveError"),
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <EdgeToEdgeLayout
          header={<ProfileScreenHeader title={t("profile.editor.title")} />}
          footer={
            <View className="px-4 pb-2 pt-3">
              <ActionButton
                busy={isSaving}
                disabled={!canSubmit}
                icon={isEditing ? "check" : "plus"}
                label={
                  isSaving
                    ? t("profile.editor.saving")
                    : isEditing
                      ? t("profile.editor.update")
                      : t("profile.editor.add")
                }
                onPress={handleSubmit}
              />
            </View>
          }
        >
          <EdgeToEdgeScrollView
      entrance
            className="flex-1"
            contentContainerClassName="gap-5 px-4 pb-8 pt-4"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ProfilePhotoPicker
              color={profile?.color ?? "#242424"}
              imageUri={imageUri}
              initials={getProfileInitials(name) || "U"}
              onChange={setImageUri}
            />

            <FormCard>
              <FormField label={t("profile.editor.nameQuestion")}>
                <FieldInput
                  autoCapitalize="words"
                  placeholder={t("profile.editor.namePlaceholder")}
                  value={name}
                  onChangeText={setName}
                />
              </FormField>
            </FormCard>

            <TrayCard
              footer={
                <Text
                  style={{ fontSize: 12.5 }}
                  tone="secondary"
                  variant="caption"
                >
                  {t(
                    isEditing
                      ? "profile.editor.savedOnDeviceEdit"
                      : "profile.editor.savedOnDeviceCreate",
                  )}
                </Text>
              }
              title={t("profile.editor.currency")}
            >
              <ListRow
                accessibilityLabel={
                  currency && currencyDisplayName
                    ? t("profile.editor.mainCurrencyAccessibility", {
                        name: currencyDisplayName,
                        code: currency.code,
                      })
                    : t("profile.editor.chooseMainCurrency")
                }
                disabled={isSaving}
                leading={
                  currency ? (
                    <Keycap size={36}>
                      <Text numberOfLines={1} adjustsFontSizeToFit variant="cardTitle">
                        {currency.symbol}
                      </Text>
                    </Keycap>
                  ) : undefined
                }
                onPress={() => {
                  Keyboard.dismiss();
                  setIsCurrencyOpen(true);
                }}
                subtitle={
                  currency?.code ??
                  t("profile.editor.chooseCurrencyDescription")
                }
                title={currencyDisplayName ?? t("profile.editor.currency")}
              />
            </TrayCard>

            <TrayCard title={t("onboarding.date")}>
              {DATE_FORMATS.map((format, index) => (
                <View key={format}>
                  {index > 0 ? <Hairline inset={14} /> : null}
                  <ChoiceChip
                    detail={formatAppDate(DATE_SAMPLE, format)}
                    disabled={isSaving}
                    label={format}
                    onPress={() => setDateFormat(format)}
                    selected={format === dateFormat}
                    wide
                  />
                </View>
              ))}
            </TrayCard>

            <TrayCard title={t("onboarding.month")}>
              <View className="flex-row flex-wrap gap-2 p-3.5">
                {MONTH_DAYS.map((day) => (
                  <ChoiceChip
                    key={day}
                    disabled={isSaving}
                    label={String(day)}
                    onPress={() => setMonthStartDay(day)}
                    selected={day === monthStartDay}
                  />
                ))}
              </View>
            </TrayCard>

            <TrayCard title={t("onboarding.week")}>
              {WEEKDAY_KEYS.map((day, dayIndex) => (
                <View key={day}>
                  {dayIndex > 0 ? <Hairline inset={14} /> : null}
                  <ChoiceChip
                    disabled={isSaving}
                    label={t(`onboarding.${day}`)}
                    onPress={() => setWeekStartDay(dayIndex)}
                    selected={dayIndex === weekStartDay}
                    wide
                  />
                </View>
              ))}
            </TrayCard>
          </EdgeToEdgeScrollView>
        </EdgeToEdgeLayout>
      </KeyboardAvoidingView>

      <CurrencySelectorSheet
        currencies={currencies}
        isOpen={isCurrencyOpen}
        selectedCode={currency?.code ?? ""}
        onOpenChange={setIsCurrencyOpen}
        onSelect={setCurrency}
      />
    </View>
  );
}
