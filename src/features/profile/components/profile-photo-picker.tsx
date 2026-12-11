import { AppAlert } from "@/shared/ui/app-alert";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Text } from "@/shared/ui/app-text";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { FilledIcon } from "@/shared/ui/filled-icon";

import { ProfileAvatar } from "./profile-avatar";

type ProfilePhotoPickerProps = {
  color: string;
  imageUri?: string;
  initials: string;
  onChange: (imageUri: string) => void;
};

export function ProfilePhotoPicker({
  color,
  imageUri,
  initials,
  onChange,
}: ProfilePhotoPickerProps) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      AppAlert.alert(
        t("profile.photo.permissionTitle"),
        t("profile.photo.permissionMessage"),
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ["images"],
      quality: 0.8,
    });

    if (!result.canceled) {
      onChange(result.assets[0].uri);
    }
  }

  return (
    <View className="items-center">
      <Pressable
        accessibilityLabel={t("profile.photo.accessibilityLabel")}
        accessibilityRole="button"
        onPress={pickPhoto}
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
      >
        <ProfileAvatar
          color={color}
          dimension={92}
          imageUri={imageUri}
          initials={initials}
          size="lg"
        />
        <View
          className="absolute -bottom-1 size-9 items-center justify-center rounded-[10px]"
          style={[
            {
              end: -4,
              backgroundColor: theme.isDark ? "#2f3038" : "#ffffff",
            },
            elevation("secondary", theme.isDark),
          ]}
        >
          <FilledIcon name="camera" size={16} />
        </View>
      </Pressable>
      <Text className="mt-3" tone="secondary" variant="caption">
        {t("profile.photo.optional")}
      </Text>
    </View>
  );
}
