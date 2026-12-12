import { useRouter } from "expo-router";
import { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewInstance } from "react-native";

import { useProfiles } from "@/features/profile/profile-provider";
import { navigateFromView } from "@/shared/motion/transition-origin";
import { useAppDate } from "@/shared/lib/use-app-date";
import { useLocalDayClock } from "@/shared/lib/use-local-day-clock";
import { useTimeOfDayGreeting } from "@/shared/lib/use-time-of-day-greeting";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import { AIChatIcon } from "@/shared/ui/ai-chat-icon";
import { IconKey } from "@/shared/ui/clerk/controls";

/** Slot height every tab reserves for this header (spacer and collapse clip). */
export const TAB_HEADER_HEIGHT = 72;

/**
 * The date, greeting and profile button shared by every tab. The bottom
 * navigation already names the current tab, so no page title is repeated here.
 * It renders without an entrance animation: it is chrome, not page content.
 */
export function TabHeader() {
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const { formatDate } = useAppDate();
  const { activeProfile } = useProfiles();
  const theme = useAppThemeColors();
  const greeting = useTimeOfDayGreeting();
  const now = useLocalDayClock();
  // The AI chat and the profile grow out of their keys and shrink back into them.
  const aiKey = useRef<ViewInstance | null>(null);
  const profileKey = useRef<ViewInstance | null>(null);
  const date = useMemo(
    () =>
      // Weekday stays localized text; the date itself follows the user's format.
      `${now.toLocaleDateString(i18n.resolvedLanguage, {
        weekday: "long",
      })}, ${formatDate(now)}`,
    [now, i18n.resolvedLanguage, formatDate],
  );

  return (
    <View className="pt-2">
      <View
        className="flex-row items-center gap-2.5 py-2 pe-2 ps-3.5"
        style={[
          {
            borderRadius: 14,
            borderCurve: "continuous",
            // The header's clip is exactly this tall; the ring needs 1px.
            margin: 1,
            backgroundColor: theme.isDark ? "#1a1a20" : "#ffffff",
          },
          elevation("raised", theme.isDark),
        ]}
      >
        <View className="min-w-0 flex-1">
          <Text
            privacyAnimation={false}
            numberOfLines={1}
            tone="accent"
            variant="eyebrow"
            style={{ fontSize: 12, lineHeight: 15 }}
          >
            {date}
          </Text>
          <Text
            privacyAnimation={false}
            accessibilityRole="header"
            numberOfLines={1}
            variant="heading"
            style={{ lineHeight: 22 }}
          >
            {t(`home.greetings.${greeting}`, {
              name: activeProfile.name.split(" ")[0],
            })}
          </Text>
        </View>

        <View
          style={{ width: 1, height: 18, backgroundColor: theme.separator }}
        />

        <IconKey
          ref={aiKey}
          accessibilityLabel={t("localAI.open")}
          onPress={() =>
            navigateFromView(aiKey.current, () => router.push("/ai"))
          }
          size={38}
        >
          <AIChatIcon color={theme.accent} size={21} />
        </IconKey>
        <IconKey
          ref={profileKey}
          accessibilityLabel={t("home.openProfile")}
          icon="account"
          onPress={() =>
            navigateFromView(profileKey.current, () =>
              router.push("/profile"),
            )
          }
          size={38}
        />
      </View>
    </View>
  );
}
