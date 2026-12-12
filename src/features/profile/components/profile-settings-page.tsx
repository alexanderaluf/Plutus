import { AppAlert } from "@/shared/ui/app-alert";
import { EdgeToEdgeScrollView } from "@/shared/ui/edge-to-edge-layout";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";

import { Text } from "@/shared/ui/app-text";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { StatusBadge } from "@/shared/ui/clerk/controls";
import { Hairline, Keycap, TrayCard } from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

import { CreditsFooter } from "./credits-footer";

type SettingsItem = {
  id: string;
  description: string;
  icon: FilledIconName;
  title: string;
  badge?: string;
};

// Settings pages are stack routes: each one slides in over Settings.
const SETTINGS_ROUTES = {
  "local-ai": "/settings/ai",
  theme: "/profile/settings/theme",
  language: "/profile/settings/language",
  backup: "/profile/settings/backup",
  converter: "/profile/settings/converter",
  security: "/profile/settings/security",
} as const;

function SettingsRow({ item }: { item: SettingsItem }) {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useAppThemeColors();

  function handlePress() {
    const route =
      SETTINGS_ROUTES[item.id as keyof typeof SETTINGS_ROUTES] ?? null;
    if (route) {
      router.push(route);
      return;
    }
    AppAlert.alert(item.title, t("settings.unavailableMessage"));
  }

  return (
    <Pressable
      accessibilityHint={item.description}
      accessibilityRole="button"
      className="flex-row items-center gap-3.5 px-3.5 py-3"
      onPress={handlePress}
      style={({ pressed }) => ({
        minHeight: 64,
        backgroundColor: pressed ? theme.surfaceSecondary : "transparent",
      })}
    >
      <Keycap icon={item.icon} size={38} />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="shrink" numberOfLines={1} variant="cardTitle">
            {item.title}
          </Text>
          {item.badge ? <StatusBadge label={item.badge} tone="accent" /> : null}
        </View>
        <Text
          numberOfLines={2}
          style={{ fontSize: 12.5, lineHeight: 17 }}
          tone="secondary"
          variant="caption"
        >
          {item.description}
        </Text>
      </View>
      <FilledIcon name="chevron-right" size={16} tone="muted" />
    </Pressable>
  );
}

function SettingsGroup({ items }: { items: SettingsItem[] }) {
  return (
    <TrayCard>
      {items.map((item, index) => (
        <View key={item.id}>
          {index > 0 ? <Hairline inset={66} /> : null}
          <SettingsRow item={item} />
        </View>
      ))}
    </TrayCard>
  );
}

function createRevealAnimation(_delay: number) {
  return undefined;
}

export function ProfileSettingsPage() {
  const { t } = useTranslation();
  const primarySettings: SettingsItem[] = [
    {
      id: "local-ai",
      title: t("localAI.settings.title"),
      description: t("localAI.settings.description"),
      icon: "smart-toy",
    },
    {
      id: "theme",
      title: t("settings.items.theme.title"),
      description: t("settings.items.theme.description"),
      icon: "tune",
    },
    {
      id: "language",
      title: t("settings.items.language.title"),
      description: t("settings.items.language.description"),
      icon: "translate",
    },
    {
      id: "formats",
      title: t("settings.items.formats.title"),
      description: t("settings.items.formats.description"),
      icon: "format-paint",
    },
    {
      id: "backup",
      title: t("settings.items.backup.title"),
      description: t("settings.items.backup.description"),
      icon: "backup",
    },
    {
      id: "security",
      title: t("settings.items.security.title"),
      description: t("settings.items.security.description"),
      icon: "lock",
    },
    {
      id: "money",
      title: t("settings.items.money.title"),
      description: t("settings.items.money.description"),
      icon: "wallet",
    },
    {
      id: "support",
      title: t("settings.items.support.title"),
      description: t("settings.items.support.description"),
      icon: "help",
    },
    {
      id: "labs",
      title: t("settings.items.labs.title"),
      description: t("settings.items.labs.description"),
      icon: "experiment",
    },
  ];
  const toolSettings: SettingsItem[] = [
    {
      id: "converter",
      title: t("settings.items.converter.title"),
      description: t("settings.items.converter.description"),
      icon: "swap-horizontal",
    },
    {
      id: "receipts",
      title: t("settings.items.receipts.title"),
      description: t("settings.items.receipts.description"),
      icon: "photo-library",
    },
    {
      id: "net-worth",
      title: t("settings.items.netWorth.title"),
      description: t("settings.items.netWorth.description"),
      icon: "trending-up",
    },
    {
      id: "achievements",
      title: t("settings.items.achievements.title"),
      description: t("settings.items.achievements.description"),
      icon: "trophy",
      badge: t("common.beta"),
    },
  ];

  return (
    <EdgeToEdgeScrollView
      entrance
      className="flex-1"
      contentContainerClassName="gap-4 px-4 pt-3"
      contentContainerStyle={{ paddingBottom: 28 }}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
    >
      <Animated.View entering={createRevealAnimation(45)}>
        <SettingsGroup items={primarySettings} />
      </Animated.View>
      <Animated.View entering={createRevealAnimation(130)}>
        <SettingsGroup items={toolSettings} />
      </Animated.View>
      <Animated.View entering={createRevealAnimation(205)}>
        <CreditsFooter />
      </Animated.View>
    </EdgeToEdgeScrollView>
  );
}
