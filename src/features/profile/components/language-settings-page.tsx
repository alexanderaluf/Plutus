import { EdgeToEdgeScrollView } from "@/shared/ui/edge-to-edge-layout";
import { haptics } from "@/shared/lib/haptics";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Text } from "@/shared/ui/app-text";

import { useLocalData } from "@/data/local-data-provider";
import type { AppLanguage } from "@/data/model/backup-document";
import { LANGUAGE_OPTIONS } from "@/localization/languages";
import { ListRow } from "@/shared/ui/clerk/controls";
import { Hairline, PageIntro, TrayCard } from "@/shared/ui/clerk/surfaces";

export function LanguageSettingsPage() {
  const { t } = useTranslation();
  const { document, updateDocument } = useLocalData();
  const [error, setError] = useState("");
  const selectedLanguage = document._local.appLanguage;

  async function selectLanguage(language: AppLanguage) {
    if (language === selectedLanguage) return;
    setError("");
    try {
      await updateDocument((current) => ({
        ...current,
        _local: { ...current._local, appLanguage: language },
      }));
      haptics.commit();
    } catch {
      setError(t("common.saveError"));
    }
  }

  return (
    <EdgeToEdgeScrollView
      entrance
      className="flex-1"
      contentContainerClassName="gap-5 px-4 pt-3"
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <PageIntro
        description={t("language.description")}
        title={t("language.heading")}
      />

      <TrayCard>
        {LANGUAGE_OPTIONS.map((option, index) => {
          const isSelected = option.code === selectedLanguage;
          return (
            <View key={option.code}>
              {index > 0 ? <Hairline inset={14} /> : null}
              <ListRow
                accessibilityLabel={t("language.accessibilityLabel", {
                  language: t(option.nameKey),
                })}
                disabled={!option.isAvailable}
                onPress={() => void selectLanguage(option.code)}
                selected={isSelected}
                subtitle={
                  option.nativeName !== t(option.nameKey)
                    ? t(option.nameKey)
                    : undefined
                }
                title={option.nativeName}
                value={
                  option.isAvailable ? undefined : t("common.comingSoon")
                }
              />
            </View>
          );
        })}
      </TrayCard>

      {error ? (
        <Text
          accessibilityRole="alert"
          className="font-sans text-sm text-danger"
        >
          {error}
        </Text>
      ) : null}
    </EdgeToEdgeScrollView>
  );
}
