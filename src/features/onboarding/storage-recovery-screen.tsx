import { AppAlert } from "@/shared/ui/app-alert";
import { Component, useState, type PropsWithChildren } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { NavigationBar } from "expo-navigation-bar";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { zipSync } from "fflate";
import { getRecoveryDirectory } from "@/data/database/safe-startup";
import { resetLocalInstallation } from "@/data/database/reset-local-installation";
import { getAttachmentsDirectory } from "@/data/attachments/attachment-store";

/** Deliberately independent of hydration, feature providers, and theme state. */
type StorageRecoveryScreenProps = {
  createCurrentSnapshot?: () => Promise<Uint8Array>;
  onReset: () => Promise<void>;
  onRetry?: () => void;
};

async function createRecoveryArchive(
  createCurrentSnapshot?: () => Promise<Uint8Array>,
) {
  const files: Record<string, Uint8Array> = {};
  const recovery = getRecoveryDirectory();
  if (recovery.exists)
    for (const item of recovery.list()) {
      if (item instanceof File && item.name.endsWith(".sqlite"))
        files[item.name] = await item.bytes();
    }
  if (createCurrentSnapshot) {
    files["current.sqlite"] = await createCurrentSnapshot();
  }
  if (!Object.keys(files).length)
    throw new Error(
      "No recovery snapshot is available. Keep this installation; do not clear app storage.",
    );
  const attachments = getAttachmentsDirectory();
  if (attachments.exists)
    for (const item of attachments.list()) {
      if (item instanceof File)
        files[`attachments/${item.name}`] = await item.bytes();
    }
  const archive = new File(Paths.cache, `plutus-recovery-${Date.now()}.zip`);
  archive.create({ overwrite: true });
  archive.writeSync(zipSync(files, { level: 0 }));
  return archive;
}

function isPickerCancellation(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}

export function StorageRecoveryScreen({
  createCurrentSnapshot,
  onReset,
  onRetry,
}: StorageRecoveryScreenProps) {
  const insets = useSafeAreaInsets();
  const [busyAction, setBusyAction] = useState<
    "save" | "share" | "reset" | null
  >(null);

  async function saveRecovery() {
    if (busyAction) return;
    setBusyAction("save");
    try {
      const archive = await createRecoveryArchive(createCurrentSnapshot);
      const directory = await Directory.pickDirectoryAsync();
      const destination = new File(directory, archive.name);
      await archive.copy(destination, { overwrite: true });
      AppAlert.alert("Recovery copy saved", `Saved as ${archive.name}.`);
    } catch (error) {
      if (!isPickerCancellation(error))
        AppAlert.alert(
          "Recovery export",
          error instanceof Error
            ? error.message
            : "Could not export recovery data.",
        );
    } finally {
      setBusyAction(null);
    }
  }

  async function shareRecovery() {
    if (busyAction) return;
    setBusyAction("share");
    try {
      const archive = await createRecoveryArchive(createCurrentSnapshot);
      if (!(await Sharing.isAvailableAsync()))
        throw new Error("File sharing is not available on this device.");
      await Sharing.shareAsync(archive.uri, {
        mimeType: "application/zip",
        dialogTitle: "Share recovery copy",
      });
    } catch (error) {
      AppAlert.alert(
        "Recovery export",
        error instanceof Error
          ? error.message
          : "Could not export recovery data.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  function confirmReset() {
    if (busyAction) return;
    AppAlert.alert(
      "Erase local data and start over?",
      "This permanently removes every profile, transaction, attachment, and local recovery snapshot. Save a recovery copy first if possible.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Erase everything",
          style: "destructive",
          onPress: async () => {
            setBusyAction("reset");
            try {
              await onReset();
            } catch (error) {
              AppAlert.alert(
                "Could not reset local data",
                error instanceof Error
                  ? error.message
                  : "Keep this installation and try again.",
              );
              setBusyAction(null);
            }
          },
        },
      ],
    );
  }

  const busy = busyAction !== null;
  return (
    <View style={{ flex: 1, backgroundColor: "#131316" }}>
      <StatusBar style="light" />
      <NavigationBar style="light" />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 28,
          paddingTop: insets.top + 28,
          paddingBottom: insets.bottom + 28,
          gap: 24,
          backgroundColor: "#131316",
        }}
      >
        <Text accessibilityRole="header" style={styles.title}>
          Your data needs recovery
        </Text>
        <View style={styles.card}>
        <Text style={styles.body}>
          Plutus could not open your saved data safely. Nothing has been reset.
          Keep the app installed and save a recovery copy before seeking help. A
          future compatible update can retry the migration.
        </Text>
        <View style={styles.hairline} />
        <Text style={[styles.body, { writingDirection: "rtl" }]}>
          לא ניתן לפתוח את הנתונים בבטחה. הנתונים לא אופסו. שמרו עותק לשחזור ואל
          תמחקו את האפליקציה או את האחסון שלה.
        </Text>
        </View>
        <View style={{ gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            void saveRecovery();
          }}
          style={[styles.button, styles.primary]}
        >
          <Text style={styles.label}>
            {busyAction === "save"
              ? "Saving…"
              : "Save recovery copy / שמירת עותק"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            void shareRecovery();
          }}
          style={[styles.button, styles.secondary]}
        >
          <Text style={styles.label}>
            {busyAction === "share" ? "Sharing…" : "Share recovery copy"}
          </Text>
        </Pressable>
        {onRetry && (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onRetry}
            style={[styles.button, styles.secondary]}
          >
            <Text style={styles.label}>
              Try again / נסו שוב
            </Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={confirmReset}
          style={styles.button}
        >
          <Text style={[styles.label, { color: "#ff6369" }]}>
            {busyAction === "reset"
              ? "Erasing local data…"
              : "Restore defaults and start onboarding"}
          </Text>
        </Pressable>
        </View>
      </ScrollView>
      <LinearGradient
        pointerEvents="none"
        aria-hidden
        colors={["rgba(19,19,22,0.92)", "rgba(19,19,22,0)"]}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: insets.top + 96,
        }}
      />
      <LinearGradient
        pointerEvents="none"
        aria-hidden
        colors={["rgba(19,19,22,0)", "rgba(19,19,22,0.92)"]}
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: insets.bottom + 128,
        }}
      />
    </View>
  );
}

// Literal Clerk dark colours: this screen must not depend on the theme.
const styles = StyleSheet.create({
  title: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  card: {
    backgroundColor: "#1e1e23",
    borderColor: "rgba(255,255,255,0.09)",
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    padding: 16,
  },
  hairline: {
    backgroundColor: "rgba(255,255,255,0.09)",
    height: StyleSheet.hairlineWidth,
  },
  body: { color: "#b7b8c2", fontSize: 15, lineHeight: 22 },
  button: {
    alignItems: "center",
    borderRadius: 10,
    justifyContent: "center",
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primary: { backgroundColor: "#6c47ff" },
  secondary: {
    backgroundColor: "#2f3038",
    borderColor: "rgba(255,255,255,0.09)",
    borderWidth: 1,
  },
  label: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
  },
});

export class StorageBoundary extends Component<
  PropsWithChildren,
  { failed: boolean; attempt: number }
> {
  state = { failed: false, attempt: 0 };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <StorageRecoveryScreen
          onReset={async () => {
            await resetLocalInstallation();
            this.setState((state) => ({
              failed: false,
              attempt: state.attempt + 1,
            }));
          }}
          onRetry={() =>
            this.setState((state) => ({
              failed: false,
              attempt: state.attempt + 1,
            }))
          }
        />
      );
    return (
      <View key={this.state.attempt} style={{ flex: 1 }}>
        {this.props.children}
      </View>
    );
  }
}
