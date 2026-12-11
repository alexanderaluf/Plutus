import { View } from "react-native";

import { useTranslation } from "react-i18next";

import { ListRow } from "@/shared/ui/clerk/controls";
import { Hairline, TrayCard } from "@/shared/ui/clerk/surfaces";

type ProfileHubActionsProps = {
  onAddProfile: () => void;
  onManageProfiles: () => void;
  onSettings: () => void;
};

export function ProfileHubActions({
  onAddProfile,
  onManageProfiles,
  onSettings,
}: ProfileHubActionsProps) {
  const { t } = useTranslation();
  return (
    <View className="gap-4">
      <TrayCard>
        <ListRow
          icon="plus"
          title={t("profile.hub.addAccount")}
          onPress={onAddProfile}
        />
        <Hairline inset={62} />
        <ListRow
          icon="account-cog"
          title={t("profile.hub.manageAccounts")}
          onPress={onManageProfiles}
        />
      </TrayCard>
      <TrayCard>
        <ListRow
          icon="cog"
          title={t("profile.hub.settings")}
          onPress={onSettings}
        />
      </TrayCard>
    </View>
  );
}
