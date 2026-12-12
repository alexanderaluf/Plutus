import type { PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";

import { EdgeToEdgeLayout } from "@/shared/ui/edge-to-edge-layout";

import { CurrencyConverterPage } from "./components/currency-converter-page";
import { DataBackupPage } from "./components/data-backup-page";
import { LanguageSettingsPage } from "./components/language-settings-page";
import { ProfileScreenHeader } from "./components/profile-screen-header";
import { ProfileSettingsPage } from "./components/profile-settings-page";
import { SecuritySettingsPage } from "./components/security-settings-page";
import { ThemeSettingsPage } from "./components/theme-settings-page";

/**
 * Settings and its pages are stack routes, so they slide in, shrink away on
 * back and follow the back swipe like every other page.
 */
function SettingsRouteScreen({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  return (
    <EdgeToEdgeLayout header={<ProfileScreenHeader title={title} />}>
      {children}
    </EdgeToEdgeLayout>
  );
}

export function SettingsScreen() {
  const { t } = useTranslation();
  return (
    <SettingsRouteScreen title={t("settings.title")}>
      <ProfileSettingsPage />
    </SettingsRouteScreen>
  );
}

export function ThemeSettingsScreen() {
  const { t } = useTranslation();
  return (
    <SettingsRouteScreen title={t("settings.items.theme.title")}>
      <ThemeSettingsPage />
    </SettingsRouteScreen>
  );
}

export function LanguageSettingsScreen() {
  const { t } = useTranslation();
  return (
    <SettingsRouteScreen title={t("language.title")}>
      <LanguageSettingsPage />
    </SettingsRouteScreen>
  );
}

export function BackupSettingsScreen() {
  const { t } = useTranslation();
  return (
    <SettingsRouteScreen title={t("settings.items.backup.title")}>
      <DataBackupPage />
    </SettingsRouteScreen>
  );
}

export function ConverterSettingsScreen() {
  const { t } = useTranslation();
  return (
    <SettingsRouteScreen title={t("settings.items.converter.title")}>
      <CurrencyConverterPage />
    </SettingsRouteScreen>
  );
}

export function SecuritySettingsScreen() {
  const { t } = useTranslation();
  return (
    <SettingsRouteScreen title={t("settings.items.security.title")}>
      <SecuritySettingsPage />
    </SettingsRouteScreen>
  );
}
