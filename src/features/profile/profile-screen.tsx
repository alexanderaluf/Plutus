import {
  EdgeToEdgeLayout,
  EdgeToEdgeScrollView,
} from "@/shared/ui/edge-to-edge-layout";
import { Text } from "@/shared/ui/app-text";
import { useRouter } from "expo-router";
import { TopGlow } from "@/shared/ui/clerk/backgrounds";
import { ActionButton } from "@/shared/ui/clerk/button";
import { ClerkShellCard } from "@/shared/ui/clerk/surfaces";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ProfileAvatar } from "./components/profile-avatar";
import { ProfileHubActions } from "./components/profile-hub-actions";
import { ProfileScreenHeader } from "./components/profile-screen-header";
import { useProfiles } from "./profile-provider";

export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { activeProfile } = useProfiles();
  const firstName = activeProfile.name.split(" ")[0];

  return (
    <EdgeToEdgeLayout
      header={<ProfileScreenHeader title={t("profile.accountsTitle")} />}
    >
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
            onSettings={() => router.push("/profile/settings")}
          />
        </View>
      </EdgeToEdgeScrollView>
    </EdgeToEdgeLayout>
  );
}
