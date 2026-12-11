import { useRouter } from "expo-router";
import { Button } from "@/shared/ui/clerk/button";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Text } from "@/shared/ui/app-text";
import { FilledIcon } from "@/shared/ui/filled-icon";

type ProfileScreenHeaderProps = {
  title: string;
  onBack?: () => void;
};

export function ProfileScreenHeader({
  title,
  onBack,
}: ProfileScreenHeaderProps) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <View className="flex-row items-center px-4 py-2">
      <Button
        accessibilityLabel={t("common.back")}
        isIconOnly
        variant="ghost"
        onPress={onBack ?? (() => router.back())}
      >
        <FilledIcon name="arrow-left" size={19} />
      </Button>
      <Text
        accessibilityRole="header"
        className="ms-3 flex-1"
        numberOfLines={1}
        style={{ fontSize: 21, lineHeight: 27 }}
        variant="title"
      >
        {title}
      </Text>
    </View>
  );
}
