import { AppAlert } from "@/shared/ui/app-alert";
import { Image, type ImageSource } from "expo-image";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { colorWithAlpha, useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";
import { Hairline, TrayCard } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";

type CreditLink = {
  accessibilityLabelKey:
    | "credits.links.alexanderAluf.accessibilityLabel"
    | "credits.links.plutus.accessibilityLabel"
    | "credits.links.projectAurora.accessibilityLabel";
  image: ImageSource;
  subtitleKey:
    | "credits.links.alexanderAluf.subtitle"
    | "credits.links.plutus.subtitle"
    | "credits.links.projectAurora.subtitle";
  titleKey:
    | "credits.links.alexanderAluf.title"
    | "credits.links.plutus.title"
    | "credits.links.projectAurora.title";
  url: string;
};

const developerLinks: CreditLink[] = [
  {
    accessibilityLabelKey: "credits.links.alexanderAluf.accessibilityLabel",
    image: require("../../../../assets/alexander-aluf.jpg"),
    subtitleKey: "credits.links.alexanderAluf.subtitle",
    titleKey: "credits.links.alexanderAluf.title",
    url: "https://github.com/alexanderaluf",
  },
  {
    accessibilityLabelKey: "credits.links.plutus.accessibilityLabel",
    image: require("../../../../assets/icons-android/splash-icon-dark.png"),
    subtitleKey: "credits.links.plutus.subtitle",
    titleKey: "credits.links.plutus.title",
    url: "https://github.com/alexanderaluf/Plutus",
  },
];

const collaborationLink: CreditLink = {
  accessibilityLabelKey: "credits.links.projectAurora.accessibilityLabel",
  image: require("../../../../assets/project-aurora.jpg"),
  subtitleKey: "credits.links.projectAurora.subtitle",
  titleKey: "credits.links.projectAurora.title",
  url: "https://github.com/ReWhite-io",
};

function CreditLinkRow({ link }: { link: CreditLink }) {
  const theme = useAppThemeColors();
  const { t } = useTranslation();
  const imageSize = 42;

  async function openLink() {
    try {
      await Linking.openURL(link.url);
    } catch {
      AppAlert.alert(
        t("credits.openLinkError.title"),
        t("credits.openLinkError.description"),
      );
    }
  }

  return (
    <Pressable
      accessibilityHint={t("credits.openInBrowser")}
      accessibilityLabel={t(link.accessibilityLabelKey)}
      accessibilityRole="link"
      className="flex-row items-center gap-3.5 px-3.5 py-3"
      onPress={openLink}
      style={({ pressed }) => ({ opacity: pressed ? 0.58 : 1 })}
    >
      <View
        className="overflow-hidden"
        style={{
          borderColor: colorWithAlpha(theme.foreground, 0.1),
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: 10,
          height: imageSize,
          width: imageSize,
        }}
      >
        <Image
          accessibilityLabel=""
          contentFit="cover"
          source={link.image}
          style={styles.image}
        />
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="bodyMedium">
          {t(link.titleKey)}
        </Text>
        <Text tone="secondary" variant="caption">
          {t(link.subtitleKey)}
        </Text>
      </View>
      <FilledIcon name="arrow-top-right" size={16} tone="muted" />
    </Pressable>
  );
}

export function CreditsFooter() {
  const { t } = useTranslation();

  return (
    <View className="gap-4 pt-2">
      <TrayCard title={t("credits.developedBy")}>
        {developerLinks.map((link, index) => (
          <View key={link.url}>
            {index > 0 ? <Hairline inset={70} /> : null}
            <CreditLinkRow link={link} />
          </View>
        ))}
      </TrayCard>
      <TrayCard title={t("credits.inCollaborationWith")}>
        <CreditLinkRow link={collaborationLink} />
      </TrayCard>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    height: "100%",
    width: "100%",
  },
});
