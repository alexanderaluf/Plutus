/**
 * The sound every Plutus notification plays: the phone's default
 * notification sound, as chosen by the user in system settings.
 *
 * - iOS: content `sound: "default"` is `UNNotificationSound.default`.
 * - Android 8+: the sound belongs to the notification channel. Channels are
 *   created without a `sound` key, which expo-notifications maps to
 *   `Settings.System.DEFAULT_NOTIFICATION_URI` (the system default). Below
 *   Android 8 the content `sound: "default"` plays the same default.
 * - In the foreground, `shouldPlaySound: true` in the notification handler.
 *
 * Every scheduled notification stores this value in `data.sound`. A
 * scheduled notification whose stored value differs (for example older ones
 * scheduled silently with `sound: false`) is cancelled and scheduled again on
 * the next sync, so a change here reaches notifications already on the phone.
 *
 * Switching to a custom sound later:
 * 1. Add the file to the `expo-notifications` plugin `sounds` array in
 *    app.json (a .wav is recommended) and make a new native build.
 * 2. Set NOTIFICATION_SOUND to its file name, e.g. "plutus.wav".
 * 3. Android only: a channel's sound cannot be changed after the channel is
 *    created. Give each channel a new id with `sound: NOTIFICATION_SOUND`, and
 *    delete the old ids with `deleteNotificationChannelAsync`.
 */
export const NOTIFICATION_SOUND = "default";

/** True when a scheduled notification already uses the current sound. */
export function usesCurrentSound(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { sound?: unknown }).sound === NOTIFICATION_SOUND
  );
}
