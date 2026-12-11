import type { TextStyle } from "react-native";

/**
 * Clerk typography for Plutus: tight Geist headings, quiet slate body, and
 * Geist Mono for technical labels. Hebrew uses Rubik with no negative tracking
 * and no uppercase.
 */
export type FontWeight = 400 | 500 | 600 | 700;

const SANS: Record<FontWeight, string> = {
  400: "Geist_400Regular",
  500: "Geist_500Medium",
  600: "Geist_600SemiBold",
  700: "Geist_700Bold",
};
const HEBREW: Record<FontWeight, string> = {
  400: "Rubik_400Regular",
  500: "Rubik_500Medium",
  600: "Rubik_600SemiBold",
  700: "Rubik_700Bold",
};

/** Font family for inline styles that cannot use a class, such as inputs. */
export function fontFamily(weight: FontWeight = 400, hebrew = false) {
  return (hebrew ? HEBREW : SANS)[weight];
}

/** The CSS font variables for a language; every font class reads them. */
export function fontVariables(hebrew: boolean) {
  const f = (weight: FontWeight) => fontFamily(weight, hebrew);
  return {
    "--font-sans": f(400),
    "--font-normal": f(400),
    "--font-medium": f(500),
    "--font-semibold": f(600),
    "--font-bold": f(700),
    "--font-manrope-medium": f(500),
    "--font-manrope-semibold": f(600),
    "--font-manrope-bold": f(700),
  };
}

export type TextVariant =
  | "display"
  | "title"
  | "heading"
  | "cardTitle"
  | "eyebrow"
  | "body"
  | "bodyMedium"
  | "caption"
  | "captionMedium"
  | "button"
  | "chip"
  | "stat"
  | "overline"
  | "mono"
  | "monoSm"
  | "code";

const TABULAR = ["tabular-nums" as const];

export function textVariantStyle(
  variant: TextVariant,
  hebrew = false,
): TextStyle {
  const sans = (
    weight: FontWeight,
    fontSize: number,
    lineHeight: number,
    em = 0,
  ): TextStyle => ({
    fontFamily: fontFamily(weight, hebrew),
    fontSize,
    lineHeight,
    letterSpacing: hebrew ? 0 : Math.round(em * fontSize * 100) / 100,
  });
  const mono = (
    weight: 400 | 500,
    fontSize: number,
    lineHeight: number,
  ): TextStyle => ({
    // Geist Mono has no Hebrew; Rubik keeps labels legible there.
    fontFamily: hebrew
      ? fontFamily(weight, true)
      : weight === 500
        ? "GeistMono_500Medium"
        : "GeistMono_400Regular",
    fontSize,
    lineHeight,
    fontVariant: TABULAR,
  });

  switch (variant) {
    case "display":
      return sans(700, 32, 38, -0.036);
    case "title":
      return sans(700, 26, 32, -0.032);
    case "heading":
      return sans(700, 17, 23, -0.018);
    case "cardTitle":
      return sans(600, 15, 20, -0.014);
    case "eyebrow":
      return sans(600, 13, 18, -0.006);
    case "bodyMedium":
      return sans(500, 14.5, 20, -0.008);
    case "caption":
      return sans(400, 13, 18.5);
    case "captionMedium":
      return sans(500, 13, 18, -0.004);
    case "button":
      return sans(500, 14.5, 19, -0.008);
    case "chip":
      return sans(500, 12.5, 16, -0.004);
    case "stat":
      return { ...sans(700, 26, 31, -0.032), fontVariant: TABULAR };
    case "overline":
      return hebrew
        ? sans(500, 12, 16)
        : {
            ...mono(500, 10.5, 14),
            letterSpacing: 0.95,
            textTransform: "uppercase",
          };
    case "mono":
      return mono(500, 13, 18);
    case "monoSm":
      return mono(400, 11.5, 16);
    case "code":
      return mono(500, 11.5, 15);
    default:
      return sans(400, 14.5, 21, -0.004);
  }
}
