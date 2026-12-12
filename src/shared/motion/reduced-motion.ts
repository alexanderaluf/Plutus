import { AccessibilityInfo } from "react-native";

/**
 * The system Reduce Motion setting ("Remove animations" on Android), kept
 * current for code that runs outside React, such as the stack's screen
 * options. Reanimated animations use `ReduceMotion.System` instead.
 */
let reduceMotion = false;

void AccessibilityInfo.isReduceMotionEnabled()
  .then((enabled) => {
    reduceMotion = enabled;
  })
  .catch(() => undefined);

AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
  reduceMotion = enabled;
});

export function isReduceMotionEnabled() {
  return reduceMotion;
}
