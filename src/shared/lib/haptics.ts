import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * The app's three haptic "feels". Each kind of operation always feels the
 * same, so people can tell what happened without looking:
 *
 * - `action`      — the navbar quick-action button. One light, crisp tap.
 * - `commit`      — a create, edit or any other change the user saved.
 *                   A rising double tap ("success"). Play it only after the
 *                   write has resolved, never for a failed save.
 * - `destructive` — a delete. A heavier double knock ("warning"/"reject").
 *                   Play it only after the delete has resolved.
 *
 * Android uses the system haptics engine (`performHapticFeedback`), which
 * needs no permission and follows the system "Touch feedback" setting.
 * `Confirm` and `Reject` exist from Android 11; older versions fall back to
 * the vibration patterns. iOS plays nothing in Low Power Mode or when system
 * haptics are off, which is the intended behaviour.
 *
 * Haptics are fire-and-forget: they never throw, never block a save and are
 * never awaited.
 */
export type HapticFeel = "action" | "commit" | "destructive";

const ANDROID_FEEL: Record<HapticFeel, Haptics.AndroidHaptics> = {
  action: Haptics.AndroidHaptics.Virtual_Key,
  commit: Haptics.AndroidHaptics.Confirm,
  destructive: Haptics.AndroidHaptics.Reject,
};

function playFallback(feel: HapticFeel): Promise<void> {
  switch (feel) {
    case "action":
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    case "commit":
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case "destructive":
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }
}

function play(feel: HapticFeel) {
  try {
    if (Platform.OS === "android") {
      Haptics.performAndroidHapticsAsync(ANDROID_FEEL[feel]).catch(() =>
        playFallback(feel).catch(() => undefined),
      );
      return;
    }
    if (Platform.OS === "ios") playFallback(feel).catch(() => undefined);
  } catch {
    // A missing native module (tests, unsupported platform) is not an error.
  }
}

export const haptics = {
  /** Navbar quick-action button. */
  action: () => play("action"),
  /** A create, edit or other data change finished successfully. */
  commit: () => play("commit"),
  /** A delete finished successfully. */
  destructive: () => play("destructive"),
};
