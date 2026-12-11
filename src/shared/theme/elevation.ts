/**
 * Clerk"s layered shadows as React Native `boxShadow`, from the Robert app.
 *
 * - Light cards: a soft ambient cascade plus a 1px ring.
 * - Dark cards: a top-lit ceramic edge plus a 1px ring.
 * - Buttons: a crisp ring with inset top light.
 *
 * Use on cards and controls, never on every row of a long list. A View whose
 * elevation depends on state needs `collapsable={false}`
 * (docs/android-mount-crash-safety.md).
 */
import type { ViewStyle } from "react-native";

export type Elevation =
  | "none"
  | "card"
  | "shell"
  | "raised"
  | "popover"
  | "pinned"
  | "primary"
  | "brand"
  | "button"
  | "dockAction"
  | "secondary"
  | "thumb"
  | "selectedBrand"
  | "glow";

const LIGHT: Record<Elevation, string> = {
  none: "",
  // Clerk live 6-layer ambient card shadow + crisp 1px ring
  card:
    "0px 0px 0px 1px rgba(19,19,22,0.065), 0px 1px 1px -0.5px rgba(19,19,22,0.05), 0px 3px 3px -1.5px rgba(19,19,22,0.045), 0px 6px 6px -3px rgba(19,19,22,0.04), 0px 12px 12px -6px rgba(19,19,22,0.03)",
  // Outer recessed double-shell container (<SignIn /> / Pricing wrapper)
  shell:
    "0px 0px 0px 1px rgba(19,19,22,0.07), 0px 2px 4px -1px rgba(19,19,22,0.05), 0px 12px 28px -10px rgba(19,19,22,0.09)",
  // Crisp inner card nested inside a shell, or raised floating panel
  raised:
    "0px 0px 0px 1px rgba(19,19,22,0.06), 0px 1px 2px 0px rgba(19,19,22,0.06), 0px 4px 10px -2px rgba(19,19,22,0.06)",
  // Clerk floating header bar & bottom dock
  popover:
    "0px 0px 0px 1px rgba(19,19,22,0.08), 0px 2px 4px -1px rgba(19,19,22,0.06), 0px 14px 32px -6px rgba(19,19,22,0.13), inset 0px 1px 0px 0px rgba(255,255,255,0.85)",
  // Bars pinned under the status bar: the shadow stays inside the page margin,
  // so the screen edge never cuts it off
  pinned:
    "0px 0px 0px 1px rgba(19,19,22,0.08), 0px 2px 4px -1px rgba(19,19,22,0.06), 0px 8px 18px -8px rgba(19,19,22,0.16), inset 0px 1px 0px 0px rgba(255,255,255,0.85)",
  // Clerk charcoal beveled button ("Continue ▸" / "Sign Up ▸")
  primary:
    "0px 0px 0px 1px rgba(19,19,22,0.86), 0px 1px 2px 0px rgba(19,19,22,0.22), 0px 5px 12px -4px rgba(19,19,22,0.22), inset 0px 1px 0px 0px rgba(255,255,255,0.18)",
  // Clerk signature #6c47ff violet beveled CTA ("Start building for free")
  brand:
    "0px 0px 0px 1px rgba(92,56,240,0.9), 0px 1px 3px 0px rgba(108,71,255,0.28), 0px 8px 20px -6px rgba(108,71,255,0.36), inset 0px 1px 0px 0px rgba(255,255,255,0.24)",
  // Clean beveled button with zero colored glow (End Call, Answer, Decline)
  button:
    "0px 0px 0px 1px rgba(19,19,22,0.16), 0px 1px 2px 0px rgba(19,19,22,0.14), inset 0px 1px 0px 0px rgba(255,255,255,0.2)",
  // Clean dock Call action keycap with crisp neutral elevation and zero colored glow
  dockAction:
    "0px 0px 0px 1px rgba(19,19,22,0.84), 0px 2px 4px -1px rgba(19,19,22,0.16), 0px 10px 22px -6px rgba(19,19,22,0.14), inset 0px 1px 0px 0px rgba(255,255,255,0.16)",
  // Clerk crisp white secondary button / keycap tile
  secondary:
    "0px 0px 0px 1px rgba(19,19,22,0.09), 0px 1px 2px 0px rgba(19,19,22,0.06), inset 0px 1px 0px 0px rgba(255,255,255,0.9)",
  // Active segmented thumb / raised chip
  thumb:
    "0px 0px 0px 1px rgba(19,19,22,0.08), 0px 1px 2px 0px rgba(19,19,22,0.07), 0px 2px 4px -1px rgba(19,19,22,0.05)",
  // Selected engine / featured card purple halo
  selectedBrand:
    "0px 0px 0px 1.5px #6c47ff, 0px 8px 22px -6px rgba(108,71,255,0.28)",
  glow: "0px 6px 24px 0px rgba(108,71,255,0.24)",
};

const DARK: Record<Elevation, string> = {
  none: "",
  // Clerk dark bento card: subtle top specular edge + hairline inner ring + ambient drop
  card:
    "0px 2px 6px 0px rgba(0,0,0,0.38), 0px 0px 0px 1px rgba(255,255,255,0.075), inset 0px 1px 0px 0px rgba(255,255,255,0.07)",
  // Outer obsidian shell
  shell:
    "0px 0px 0px 1px rgba(255,255,255,0.095), 0px 14px 32px -8px rgba(0,0,0,0.62)",
  // Inner ceramic panel inside a dark shell
  raised:
    "0px 0px 0px 1px rgba(255,255,255,0.08), 0px 4px 12px -2px rgba(0,0,0,0.5), inset 0px 1px 0px 0px rgba(255,255,255,0.08)",
  // Floating dark navbar / dock
  popover:
    "0px 0px 0px 1px rgba(255,255,255,0.11), 0px 18px 38px -6px rgba(0,0,0,0.74), inset 0px 1px 0px 0px rgba(255,255,255,0.09)",
  pinned:
    "0px 0px 0px 1px rgba(255,255,255,0.11), 0px 10px 20px -10px rgba(0,0,0,0.72), inset 0px 1px 0px 0px rgba(255,255,255,0.09)",
  // Clerk dark violet primary button
  primary:
    "0px 0px 0px 1px rgba(151,133,255,0.55), 0px 2px 6px 0px rgba(0,0,0,0.45), 0px 8px 22px -6px rgba(108,71,255,0.45), inset 0px 1px 0px 0px rgba(255,255,255,0.24)",
  // Vivid Clerk violet bevel
  brand:
    "0px 0px 0px 1px rgba(151,133,255,0.6), 0px 2px 6px 0px rgba(0,0,0,0.45), 0px 8px 22px -6px rgba(108,71,255,0.48), inset 0px 1px 0px 0px rgba(255,255,255,0.26)",
  // Clean beveled button with zero colored glow (End Call, Answer, Decline)
  button:
    "0px 0px 0px 1px rgba(255,255,255,0.14), 0px 2px 4px 0px rgba(0,0,0,0.36), inset 0px 1px 0px 0px rgba(255,255,255,0.22)",
  // Clean dock Call action keycap with crisp neutral shadow and zero colored glow
  dockAction:
    "0px 0px 0px 1px rgba(255,255,255,0.16), 0px 4px 12px -2px rgba(0,0,0,0.5), inset 0px 1px 0px 0px rgba(255,255,255,0.22)",
  // Clerk dark metallic slate secondary button ("Upgrade to Pro plan")
  secondary:
    "0px 0px 0px 1px rgba(255,255,255,0.11), 0px 1px 3px 0px rgba(0,0,0,0.42), inset 0px 1px 0px 0px rgba(255,255,255,0.10)",
  // Active segmented thumb / chip
  thumb:
    "0px 0px 0px 1px rgba(255,255,255,0.12), 0px 1.5px 3px 0px rgba(0,0,0,0.45), inset 0px 1px 0px 0px rgba(255,255,255,0.08)",
  // Featured / selected card in dark mode
  selectedBrand:
    "0px 0px 0px 1.5px #9785ff, 0px 10px 26px -6px rgba(108,71,255,0.44), inset 0px 1px 0px 0px rgba(93,227,255,0.18)",
  glow: "0px 6px 28px 2px rgba(108,71,255,0.34)",
};

export function elevation(level: Elevation, isDark: boolean): ViewStyle {
  const shadow = (isDark ? DARK : LIGHT)[level];
  return shadow ? { boxShadow: shadow } : {};
}
