import { EntranceSections } from "@/shared/ui/page-entrance";
import { IconKey, StatusBadge } from "@/shared/ui/clerk/controls";
import { ClerkShellCard, CodePill, PageIntro } from "@/shared/ui/clerk/surfaces";
import { Pressable, View } from "react-native";

import { Text } from "@/shared/ui/app-text";
import { useTranslation } from "react-i18next";

import { useLocalData } from "@/data/local-data-provider";
import { selectProfileRecordCounts } from "@/data/selectors/document-selectors";
import { FilledIcon } from "@/shared/ui/filled-icon";

import type { UserProfile } from "../types";
import { ProfileAvatar } from "./profile-avatar";

type ProfileListProps = {
  profiles: UserProfile[];
  activeProfileId: string;
  onSelect: (profileId: string) => void;
  onEdit: (profile: UserProfile) => void;
  onDelete: (profile: UserProfile) => void;
  onCreate: () => void;
};

type ProfileCardProps = Omit<ProfileListProps, "profiles" | "onCreate"> & {
  profile: UserProfile;
};

function ProfileCard({
  activeProfileId,
  profile,
  onSelect,
  onEdit,
  onDelete,
}: ProfileCardProps) {
  const { t } = useTranslation();
  const { document } = useLocalData();
  const isActive = profile.id === activeProfileId;
  const counts = selectProfileRecordCounts(document, profile.id);
  const roleLabel =
    profile.role === "Personal"
      ? t("profile.manage.roles.personal")
      : profile.role === "Shared budget"
        ? t("profile.manage.roles.sharedBudget")
        : profile.role;

  return (
    <Pressable
      accessibilityLabel={t("profile.manage.select", { name: profile.name })}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      onPress={() => onSelect(profile.id)}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <ClerkShellCard
        footer={
          <View className="flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-1.5">
              <CodePill>
                {t("profile.manage.card.accounts", { count: counts.accounts })}
              </CodePill>
              <CodePill>
                {t("profile.manage.card.transactions", {
                  count: counts.transactions,
                })}
              </CodePill>
            </View>
            <View className="flex-row items-center gap-2">
              <IconKey
                accessibilityLabel={t("profile.manage.edit", {
                  name: profile.name,
                })}
                icon="pencil"
                iconSize={15}
                onPress={() => onEdit(profile)}
                size={34}
              />
              <IconKey
                accessibilityLabel={t("profile.manage.delete.accessibility", {
                  name: profile.name,
                })}
                onPress={() => onDelete(profile)}
                size={34}
              >
                <FilledIcon name="delete" size={15} tone="danger" />
              </IconKey>
            </View>
          </View>
        }
        innerClassName="flex-row items-center gap-3 p-3.5"
        prismatic={isActive}
      >
        <ProfileAvatar
          color={profile.color}
          imageUri={profile.imageUri}
          initials={profile.initials}
          size="md"
        />
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} variant="cardTitle">
            {profile.name}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontSize: 12.5 }}
            tone="secondary"
            variant="caption"
          >
            {`${roleLabel} · ${profile.currencyCode.toUpperCase()}`}
          </Text>
        </View>
        {isActive ? (
          <StatusBadge
            label={t("profile.manage.card.active")}
            tone="accent"
          />
        ) : null}
      </ClerkShellCard>
    </Pressable>
  );
}

export function ProfileList({
  profiles,
  activeProfileId,
  onSelect,
  onEdit,
  onDelete,
  onCreate,
}: ProfileListProps) {
  const { t } = useTranslation();

  // The heading, then each profile card, enter in turn.
  return (
    <EntranceSections className="gap-4">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <PageIntro
            description={t("profile.manage.description")}
            title={t("profile.manage.profiles")}
          />
        </View>
        <IconKey
          accessibilityLabel={t("profile.manage.create")}
          icon="plus"
          onPress={onCreate}
        />
      </View>

      {profiles.map((profile) => (
        <ProfileCard
          key={profile.id}
          activeProfileId={activeProfileId}
          profile={profile}
          onDelete={onDelete}
          onEdit={onEdit}
          onSelect={onSelect}
        />
      ))}
    </EntranceSections>
  );
}
