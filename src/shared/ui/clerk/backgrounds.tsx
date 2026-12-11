import { useId } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, {
  Circle,
  Defs,
  Mask,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useAppThemeColors } from "@/shared/theme/app-theme";

/**
 * Clerk's decorative backgrounds: never interactive, hidden from screen
 * readers, and faded so text stays sharp. Use at most one per screen.
 */
function useSvgId(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

/** Fine dot matrix that fades out downwards. */
export function DotGrid({ style }: { style?: StyleProp<ViewStyle> }) {
  const { isDark } = useAppThemeColors();
  const id = useSvgId("dots");
  return (
    <Svg pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, style]}>
      <Defs>
        <Pattern id={`${id}p`} width={14} height={14} patternUnits="userSpaceOnUse">
          <Circle
            cx={7}
            cy={7}
            r={0.95}
            fill={isDark ? "#ffffff" : "#131316"}
            fillOpacity={isDark ? 0.12 : 0.14}
          />
        </Pattern>
        <RadialGradient id={`${id}g`} cx="50%" cy="0%" r="85%">
          <Stop offset="0" stopColor="#fff" stopOpacity="1" />
          <Stop offset="0.55" stopColor="#fff" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </RadialGradient>
        <Mask id={`${id}m`} x="0" y="0" width="100%" height="100%">
          <Rect width="100%" height="100%" fill={`url(#${id}g)`} />
        </Mask>
      </Defs>
      <Rect
        width="100%"
        height="100%"
        fill={`url(#${id}p)`}
        mask={`url(#${id}m)`}
      />
    </Svg>
  );
}

/** The dot matrix behind a page's header. Place it before the scroller. */
export function HeaderDots() {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, height: 320 }}
    >
      <DotGrid />
    </View>
  );
}

/** Diagonal hatching for empty icon tiles. */
export function Hatch() {
  const { isDark } = useAppThemeColors();
  const id = useSvgId("hatch");
  return (
    <Svg pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern
          id={id}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <Rect
            width="4"
            height="10"
            fill={isDark ? "#ffffff" : "#131316"}
            fillOpacity={isDark ? 0.055 : 0.045}
          />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Clerk's soft aura at the top of a hero card, in the given colour. */
export function TopGlow({
  color,
  intensity,
}: {
  color?: string;
  intensity?: number;
}) {
  const theme = useAppThemeColors();
  const id = useSvgId("glow");
  const k = intensity ?? (theme.isDark ? 1 : 0.65);
  const tint = color ?? theme.accentSolid;
  return (
    <Svg pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="0%" r="78%">
          <Stop
            offset="0"
            stopColor={color ?? theme.sky}
            stopOpacity={0.2 * k}
          />
          <Stop offset="0.5" stopColor={tint} stopOpacity={0.14 * k} />
          <Stop offset="1" stopColor={tint} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
