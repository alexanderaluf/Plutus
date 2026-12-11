import { useEffect, useMemo } from "react";
import { Appearance, processColor } from "react-native";
import { Uniwind, useCSSVariable, useUniwind } from "uniwind";

import { useLocalData } from "@/data/local-data-provider";
import type { AccentColorId } from "@/data/model/backup-document";
import { useAppLocalization } from "@/localization/localization-provider";

import { fontVariables } from "./typography";

type AccentOption = {
  id: AccentColorId;
  label: string;
  swatch: string;
  /** `accent` is legible as text; in light it is also the solid fill. */
  light: { accent: string; foreground: string };
  dark: { accent: string; foreground: string };
};

export const ACCENT_OPTIONS: AccentOption[] = [
  {
    id: "cyan",
    label: "Cyan",
    swatch: "#45BCD4",
    light: { accent: "#087E8B", foreground: "#FFFFFF" },
    dark: { accent: "#70D2EB", foreground: "#083442" },
  },
  {
    id: "blue",
    label: "Blue",
    swatch: "#4D8FF7",
    light: { accent: "#2563EB", foreground: "#FFFFFF" },
    dark: { accent: "#7DB3FF", foreground: "#0B2850" },
  },
  {
    id: "violet",
    label: "Violet",
    // Clerk's own purple.
    swatch: "#6C47FF",
    light: { accent: "#6C47FF", foreground: "#FFFFFF" },
    dark: { accent: "#9785FF", foreground: "#17102E" },
  },
  {
    id: "rose",
    label: "Rose",
    swatch: "#E36A98",
    light: { accent: "#B83768", foreground: "#FFFFFF" },
    dark: { accent: "#F187AE", foreground: "#4B1028" },
  },
  {
    id: "coral",
    label: "Coral",
    swatch: "#EA685B",
    light: { accent: "#BB4034", foreground: "#FFFFFF" },
    dark: { accent: "#FF958A", foreground: "#4C130E" },
  },
  {
    id: "amber",
    label: "Amber",
    swatch: "#D99A2B",
    light: { accent: "#966000", foreground: "#FFFFFF" },
    dark: { accent: "#F2C66D", foreground: "#3E2900" },
  },
  {
    id: "green",
    label: "Green",
    swatch: "#42B77B",
    light: { accent: "#177849", foreground: "#FFFFFF" },
    dark: { accent: "#7ADDAA", foreground: "#123D29" },
  },
  {
    id: "lime",
    label: "Lime",
    swatch: "#86AD3A",
    light: { accent: "#557817", foreground: "#FFFFFF" },
    dark: { accent: "#B9DB72", foreground: "#2D3D0D" },
  },
];

const MAX_ALPHA_CACHE_ENTRIES = 512;
const alphaColorCache = new Map<string, string>();

export function colorWithAlpha(color: string, alpha: number) {
  const normalized = color.trim();
  const clamped = Math.min(Math.max(alpha, 0), 1);
  const key = `${normalized}|${clamped}`;
  const cached = alphaColorCache.get(key);
  if (cached !== undefined) return cached;

  const processed = processColor(normalized);
  const result =
    typeof processed !== "number"
      ? normalized
      : `rgba(${(processed >>> 16) & 255}, ${(processed >>> 8) & 255}, ${processed & 255}, ${clamped})`;
  if (alphaColorCache.size >= MAX_ALPHA_CACHE_ENTRIES) {
    alphaColorCache.clear();
  }
  alphaColorCache.set(key, result);
  return result;
}

/** Mixes two opaque colours; `amount` is the share of `target`. */
export function mixColors(color: string, target: string, amount: number) {
  const from = processColor(color.trim());
  const to = processColor(target.trim());
  if (typeof from !== "number" || typeof to !== "number") return color;
  const channel = (shift: number) => {
    const a = (from >>> shift) & 255;
    const b = (to >>> shift) & 255;
    return Math.round(a + (b - a) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

function rgbChannels(color: string) {
  const value = processColor(color.trim());
  return typeof value === "number"
    ? [(value >>> 16) & 255, (value >>> 8) & 255, value & 255]
    : null;
}

function luminance([r, g, b]: number[]) {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: number, b: number) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function hslToRgb(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h * 12) % 12;
    return Math.round(
      255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))),
    );
  };
  return [channel(0), channel(8), channel(4)];
}

const RECORD_INK_CONTRAST = 4.5;
const recordInkCache = new Map<string, string>();

/**
 * A record's own colour made legible as an icon. People pick colours like
 * yellow or sky blue that vanish on a white tile (and navy on a dark one), so
 * the hue is kept and only its lightness moves until the icon stands out.
 */
export function recordInk(color: string, isDark: boolean) {
  const key = `${color}|${isDark}`;
  const cached = recordInkCache.get(key);
  if (cached !== undefined) return cached;

  const rgb = rgbChannels(color);
  let result = color;
  // Measured against the tile, which is the page surface tinted by the colour.
  const surface = isDark ? [30, 30, 35] : [255, 255, 255];
  const tint = isDark ? 0.2 : 0.12;
  const tile =
    rgb && luminance(rgb.map((v, i) => v * tint + surface[i] * (1 - tint)));
  if (rgb && tile !== null && tile !== undefined) {
    const [r, g, b] = rgb.map((v) => v / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    const h =
      d === 0
        ? 0
        : (max === r
            ? ((g - b) / d + 6) % 6
            : max === g
              ? (b - r) / d + 2
              : (r - g) / d + 4) / 6;
    let ink = rgb;
    const step = isDark ? 0.02 : -0.02;
    while (
      contrast(luminance(ink), tile) < RECORD_INK_CONTRAST &&
      l + step > 0 &&
      l + step < 1
    ) {
      l += step;
      ink = hslToRgb(h, s, l);
    }
    if (ink !== rgb)
      result = `#${ink.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  }
  if (recordInkCache.size >= MAX_ALPHA_CACHE_ENTRIES) recordInkCache.clear();
  recordInkCache.set(key, result);
  return result;
}

/** Top and bottom stops of a Clerk beveled fill. */
export function bevel(color: string): readonly [string, string] {
  return [mixColors(color, "#ffffff", 0.11), mixColors(color, "#000000", 0.08)];
}

/**
 * Accent-dependent variables for one theme. Light primary buttons stay Clerk
 * charcoal for every accent; dark ones take the accent's solid colour.
 */
function accentVariables(option: AccentOption, dark: boolean) {
  const ink = dark ? option.dark.accent : option.light.accent;
  const solid = option.light.accent;
  return {
    "--brand": ink,
    "--brand-solid": solid,
    "--brand-foreground": dark
      ? option.dark.foreground
      : option.light.foreground,
    "--brand-soft": colorWithAlpha(solid, dark ? 0.22 : 0.07),
    "--focus": ink,
    "--link": ink,
    ...(dark ? { "--accent": solid, "--accent-foreground": "#ffffff" } : {}),
  };
}

const THEME_VARIABLES = [
  "--background",
  "--shell",
  "--foreground",
  "--foreground-secondary",
  "--surface",
  "--surface-secondary",
  "--surface-tertiary",
  "--overlay",
  "--border",
  "--separator",
  "--muted",
  "--brand",
  "--brand-solid",
  "--brand-foreground",
  "--brand-soft",
  "--sky",
  "--accent",
  "--accent-foreground",
  "--field-background",
  "--field-border",
  "--field-placeholder",
  "--success",
  "--success-solid",
  "--warning",
  "--warning-solid",
  "--danger",
  "--danger-solid",
] as const;

/**
 * Theme colours for inline styles.
 *
 * - `accent` is the person's accent, legible as text, icons and selection.
 *   `accentForeground` is the ink for anything drawn on top of `accent`.
 * - `accentSolid` is the vivid fill for dots and progress (white ink).
 * - `primary` is Clerk's main action: charcoal in light, the accent in dark.
 * - `success`, `warning` and `danger` are text-safe; use the `…Solid` twins
 *   for dots and bars.
 */
export function useAppThemeColors() {
  const values = useCSSVariable(THEME_VARIABLES as unknown as string[]);
  const { theme } = useUniwind();
  const isDark = theme === "dark";
  // Primitive, so the memo holds while the colours are unchanged.
  const signature = values.join("|");

  return useMemo(() => {
    const [
      background,
      shell,
      foreground,
      foregroundSecondary,
      surface,
      surfaceSecondary,
      surfaceTertiary,
      overlay,
      border,
      separator,
      muted,
      accent,
      accentSolid,
      accentForeground,
      accentSoft,
      sky,
      primary,
      primaryForeground,
      fieldBackground,
      fieldBorder,
      fieldPlaceholder,
      success,
      successSolid,
      warning,
      warningSolid,
      danger,
      dangerSolid,
    ] = signature.split("|");
    return {
      accent,
      accentForeground,
      accentSoft,
      accentSolid,
      background,
      border,
      danger,
      dangerSolid,
      fieldBackground,
      fieldBorder,
      fieldPlaceholder,
      foreground,
      foregroundSecondary,
      isDark,
      muted,
      overlay,
      primary,
      primaryForeground,
      separator,
      shell,
      sky,
      success,
      successSolid,
      surface,
      surfaceSecondary,
      surfaceTertiary,
      warning,
      warningSolid,
    };
  }, [signature, isDark]);
}

export type AppThemeColors = ReturnType<typeof useAppThemeColors>;

export function AppThemeController() {
  const { document } = useLocalData();
  const { accentColor, themeMode } = document._local;
  const { language } = useAppLocalization();

  useEffect(() => {
    const fonts = fontVariables(language === "he");
    Uniwind.updateCSSVariables("light", fonts);
    Uniwind.updateCSSVariables("dark", fonts);
  }, [language]);

  useEffect(() => {
    const accent =
      ACCENT_OPTIONS.find((option) => option.id === accentColor) ??
      ACCENT_OPTIONS[0];
    Uniwind.updateCSSVariables("light", accentVariables(accent, false));
    Uniwind.updateCSSVariables("dark", accentVariables(accent, true));
    Appearance.setColorScheme(
      themeMode === "system" ? "unspecified" : themeMode,
    );
    Uniwind.setTheme(themeMode);
  }, [accentColor, themeMode]);

  return null;
}
