import { EdgeToEdgeScrollView } from "@/shared/ui/edge-to-edge-layout";
import { haptics } from "@/shared/lib/haptics";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Text } from "@/shared/ui/app-text";

import { useLocalData } from "@/data/local-data-provider";
import {
  THEME_MODES,
  type AccentColorId,
  type ThemeMode,
} from "@/data/model/backup-document";
import { ACCENT_OPTIONS } from "@/shared/theme/app-theme";
import { ListRow } from "@/shared/ui/clerk/controls";
import { Hairline, PageIntro, TrayCard } from "@/shared/ui/clerk/surfaces";
import { GlassSegmentedControl } from "@/shared/ui/glass-segmented-control";

export function ThemeSettingsPage() {
  const { t } = useTranslation();
  const { document, updateDocument } = useLocalData();
  const { accentColor, themeMode } = document._local;
  const [error, setError] = useState<"accent" | "appearance" | null>(null);
  const modeOptions = THEME_MODES.map((mode) => ({
    label: t(`theme.modes.${mode}`),
    value: mode,
  }));

  async function setThemeMode(mode: ThemeMode) {
    if (mode === themeMode) return;
    setError(null);
    try {
      await updateDocument((current) => ({
        ...current,
        _local: { ...current._local, themeMode: mode },
      }));
      haptics.commit();
    } catch {
      setError("appearance");
    }
  }

  async function setAccentColor(nextAccent: AccentColorId) {
    if (nextAccent === accentColor) return;
    setError(null);
    try {
      await updateDocument((current) => ({
        ...current,
        _local: { ...current._local, accentColor: nextAccent },
      }));
      haptics.commit();
    } catch {
      setError("accent");
    }
  }

  return (
    <EdgeToEdgeScrollView
      entrance
      className="flex-1"
      contentContainerClassName="gap-6 px-4 pt-3"
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="gap-3">
        <PageIntro
          description={t("theme.appearanceDescription")}
          title={t("theme.appearance")}
        />
        <GlassSegmentedControl
          accessibilityLabel={t("theme.appearanceAccessibility")}
          onChange={(mode) => void setThemeMode(mode)}
          options={modeOptions}
          value={themeMode}
        />
      </View>

      <View className="gap-3">
        <PageIntro
          description={t("theme.accentDescription")}
          title={t("theme.accentColor")}
        />
        <TrayCard>
          {ACCENT_OPTIONS.map((option, index) => {
            const label = t(`theme.accents.${option.id}`);
            return (
              <View key={option.id}>
                {index > 0 ? <Hairline inset={56} /> : null}
                <ListRow
                  accessibilityLabel={t("theme.accentAccessibility", {
                    color: label,
                  })}
                  leading={
                    <View
                      className="size-7 rounded-lg"
                      style={{
                        backgroundColor: option.swatch,
                        borderColor: "rgba(127,127,140,0.35)",
                        borderWidth: 1,
                      }}
                    />
                  }
                  onPress={() => void setAccentColor(option.id)}
                  selected={option.id === accentColor}
                  title={label}
                />
              </View>
            );
          })}
        </TrayCard>
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          className="font-sans text-sm text-danger"
        >
          {t(
            error === "appearance"
              ? "theme.appearanceSaveError"
              : "theme.accentSaveError",
          )}
        </Text>
      ) : null}
    </EdgeToEdgeScrollView>
  );
}
