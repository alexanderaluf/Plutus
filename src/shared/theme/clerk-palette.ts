/**
 * Clerk palette as plain constants, for surfaces that render outside the theme
 * providers (root window, app alerts, storage recovery). Keep it equal to the
 * variables in global.css.
 */
export const CLERK_PALETTE = {
  light: {
    background: "#f7f7f8",
    shell: "#f1f1f4",
    surface: "#ffffff",
    surfaceSecondary: "#f7f7f8",
    overlay: "#ffffff",
    border: "#e3e3e7",
    separator: "#ececef",
    foreground: "#131316",
    foregroundSecondary: "#5e5f6e",
    muted: "#6f7180",
    accent: "#6c47ff",
    danger: "#ce2c31",
    backdrop: "rgba(19, 19, 22, 0.34)",
  },
  dark: {
    background: "#131316",
    shell: "#17171c",
    surface: "#1e1e23",
    surfaceSecondary: "#25252b",
    overlay: "#1c1c21",
    border: "#2b2b34",
    separator: "#26262f",
    foreground: "#fafafb",
    foregroundSecondary: "#a1a2b0",
    muted: "#8b8c9b",
    accent: "#9785ff",
    danger: "#ff6369",
    backdrop: "rgba(0, 0, 0, 0.68)",
  },
} as const;

/** Clerk's charcoal primary action, top to bottom. */
export const CHARCOAL_BEVEL = ["#3a3b44", "#24252b"] as const;
/** Clerk's red action, top to bottom. White text on it passes 4.5:1. */
export const DANGER_BEVEL = ["#dc3d43", "#c62a2f"] as const;
