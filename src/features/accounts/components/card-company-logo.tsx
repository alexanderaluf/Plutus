import { Image, type ImageSource } from "expo-image";
import { StyleSheet, View } from "react-native";

import { CARD_COMPANIES } from "@/data/model/account-record";
import { FilledIcon } from "@/shared/ui/filled-icon";

type CardCompany = (typeof CARD_COMPANIES)[number];

// The account's persisted cardCompany identifies its bundled logo across
// reinstalls and backup restores. Never persist Metro's numeric asset IDs.
const logos: Record<CardCompany, ImageSource | null> = {
  Visa: require("../../../../assets/images/card-companies-logos/visa.svg"),
  Mastercard: require("../../../../assets/images/card-companies-logos/Mastercard-logo.svg"),
  "American Express": require("../../../../assets/images/card-companies-logos/american-express.svg"),
  Isracard: require("../../../../assets/images/card-companies-logos/Isracard_2023_Logo.svg.webp"),
  "Diners Club": require("../../../../assets/images/card-companies-logos/diners.svg"),
  Discover: require("../../../../assets/images/card-companies-logos/Discover_Card_logo.svg.webp"),
  JCB: require("../../../../assets/images/card-companies-logos/jcb.svg"),
  UnionPay: require("../../../../assets/images/card-companies-logos/unionpay.svg"),
  Other: null,
};

/** The issuer's logo on a white plate. */
export function CardCompanyLogo({
  company,
  width = 88,
  height = 52,
}: {
  company: string;
  width?: number;
  height?: number;
}) {
  const knownCompany = CARD_COMPANIES.find((name) => name === company);
  const source = knownCompany ? logos[knownCompany] : null;

  return (
    <View style={[styles.plate, { width, height }]}>
      {source ? (
        <Image
          accessibilityLabel={`${company} logo`}
          contentFit="contain"
          source={source}
          style={{
            height: Math.round(height * 0.62),
            width: Math.round(width * 0.78),
          }}
        />
      ) : (
        <FilledIcon
          color="#343434"
          name="credit-card"
          size={Math.round(height * 0.54)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "rgba(19, 19, 22, 0.1)",
    borderRadius: 8,
    borderWidth: 1,
    flexShrink: 0,
    justifyContent: "center",
    overflow: "hidden",
  },
});
