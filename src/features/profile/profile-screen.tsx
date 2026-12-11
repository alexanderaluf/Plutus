import {
  EdgeToEdgeLayout,
  EdgeToEdgeScrollView,
} from "@/shared/ui/edge-to-edge-layout";
import { Text } from "@/shared/ui/app-text";
import { useRouter } from "expo-router";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { ActionButton } from "@/shared/ui/clerk/button";
import { ClerkShellCard } from "@/shared/ui/clerk/surfaces";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, View } from "react-native";

import { CurrencyConverterPage } from "./components/currency-converter-page";
import { DataBackupPage } from "./components/data-backup-page";
import { LanguageSettingsPage } from "./components/language-settings-page";
import { ProfileAvatar } from "./components/profile-avatar";
import { ProfileHubActions } from "./components/profile-hub-actions";
import { ProfileScreenHeader } from "./components/profile-screen-header";
import { ProfileSettingsPage } from "./components/profile-settings-page";
import { SecuritySettingsPage } from "./components/security-settings-page";
import { ThemeSettingsPage } from "./components/theme-settings-page";
import { useProfiles } from "./profile-provider";

type ProfilePage =
  | "profile"
  | "settings"
  | "theme"
  | "language"
  | "backup"
  | "converter"
  | "security";

// Pages opened from Settings; back returns to Settings.
const SETTINGS_PAGES: readonly ProfilePage[] = [
  "theme",
  "language",
  "backup",
  "converter",
  "security",
];

export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { activeProfile } = useProfiles();
  const [page, setPage] = useState<ProfilePage>("profile");
  const firstName = activeProfile.name.split(" ")[0];

  useEffect(() => {
    if (page === "profile") return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setPage((current) =>
          SETTINGS_PAGES.includes(current) ? "settings" : "profile",
        );
        return true;
      },
    );

    return () => subscription.remove();
  }, [page]);

  const title =
    page === "theme"
      ? t("settings.items.theme.title")
      : page === "language"
        ? t("language.title")
        : page === "backup"
          ? t("settings.items.backup.title")
          : page === "converter"
            ? t("settings.items.converter.title")
            : page === "security"
              ? t("settings.items.security.title")
              : page === "settings"
              ? t("settings.title")
              : t("profile.accountsTitle");

  return (
    <EdgeToEdgeLayout
      header={
        <ProfileScreenHeader
          onBack={
            SETTINGS_PAGES.includes(page)
              ? () => setPage("settings")
              : page === "settings"
                ? () => setPage("profile")
                : undefined
          }
          title={title}
        />
      }
    >
      {page === "settings" ? (
        <ProfileSettingsPage
          onOpenBackup={() => setPage("backup")}
          onOpenConverter={() => setPage("converter")}
          onOpenLanguage={() => setPage("language")}
          onOpenSecurity={() => setPage("security")}
          onOpenTheme={() => setPage("theme")}
        />
      ) : page === "security" ? (
        <SecuritySettingsPage />
      ) : page === "theme" ? (
        <ThemeSettingsPage />
      ) : page === "language" ? (
        <LanguageSettingsPage />
      ) : page === "backup" ? (
        <DataBackupPage />
      ) : page === "converter" ? (
        <CurrencyConverterPage />
      ) : (
        <EdgeToEdgeScrollView
      entrance
          className="flex-1"
          contentContainerClassName="px-4"
          contentContainerStyle={{ paddingTop: 12 }}
        >
          <ClerkShellCard
            background={<TopGlow />}
            innerClassName="items-center px-5 pb-5 pt-7"
            prismatic
          >
            <ProfileAvatar
              // Left undefined so the avatar follows the theme accent color.
              imageUri={activeProfile.imageUri}
              dimension={76}
              initials={activeProfile.initials}
              size="lg"
            />
            <Text className="mt-4 text-center" variant="title">
              {t("profile.greeting", { name: firstName })}
            </Text>
            <View className="mt-4 w-full">
              <ActionButton
                icon="pencil"
                label={t("profile.manageProfile")}
                onPress={() =>
                  router.push({
                    pathname: "/profile/user",
                    params: { mode: "edit", profileId: activeProfile.id },
                  })
                }
                size="md"
                variant="secondary"
              />
            </View>
          </ClerkShellCard>

          <View className="mt-5">
            <ProfileHubActions
              onAddProfile={() =>
                router.push({
                  pathname: "/profile/user",
                  params: { mode: "create" },
                })
              }
              onManageProfiles={() => router.push("/profile/manage")}
              onSettings={() => setPage("settings")}
            />
          </View>
        </EdgeToEdgeScrollView>
      )}
    </EdgeToEdgeLayout>
  );
}
