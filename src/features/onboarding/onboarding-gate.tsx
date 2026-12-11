import { AppAlert } from "@/shared/ui/app-alert";
import { haptics } from "@/shared/lib/haptics";
import { useState, type PropsWithChildren } from "react";
import { View } from "react-native";
import { ActionButton } from "@/shared/ui/clerk/button";
import { StatusBadge } from "@/shared/ui/clerk/controls";
import { useSQLiteContext } from "expo-sqlite";
import { useTranslation } from "react-i18next";
import { clearLocalAttachmentStorage } from "@/data/attachments/attachment-store";
import { useLocalData } from "@/data/local-data-provider";
import { createDefaultBackup } from "@/data/model/default-backup";
import { getSetupStatus } from "@/data/model/onboarding";
import { OnboardingScreen } from "./onboarding-screen";
import { StorageRecoveryScreen } from "./storage-recovery-screen";

export function OnboardingGate({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const { document, replaceDocument, updateDocument } = useLocalData();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const status = getSetupStatus(document);
  if (busy || status === "setup")
    return <OnboardingScreen onBusyChange={setBusy} />;
  if (status === "recovery")
    return (
      <StorageRecoveryScreen
        createCurrentSnapshot={() => database.serializeAsync()}
        onReset={async () => {
          await replaceDocument(createDefaultBackup());
          clearLocalAttachmentStorage();
          haptics.destructive();
        }}
      />
    );

  async function leaveDemo() {
    AppAlert.alert(
      t("onboarding.demoExitTitle"),
      t("onboarding.demoExitDescription"),
      [
        { text: t("backup.cancel"), style: "cancel" },
        {
          text: t("onboarding.demoExit"),
          style: "destructive",
          onPress: async () => {
            setLeaving(true);
            try {
              await updateDocument((current) => {
                if (current._local.dataMode !== "demo")
                  throw new Error(t("onboarding.retry"));
                return createDefaultBackup();
              });
              haptics.destructive();
            } catch {
              AppAlert.alert(t("onboarding.failed"), t("onboarding.retry"));
            } finally {
              setLeaving(false);
            }
          },
        },
      ],
    );
  }
  return (
    <View className="flex-1 bg-background">
      {children}
      {document._local.dataMode === "demo" && (
        <View className="flex-row items-center justify-between gap-3 border-t border-border bg-shell px-4 pb-5 pt-2.5">
          <StatusBadge label={t("onboarding.demoBadge")} tone="accent" />
          <ActionButton
            disabled={leaving}
            label={t("onboarding.demoExit")}
            onPress={() => {
              void leaveDemo();
            }}
            size="sm"
            variant="secondary"
          />
        </View>
      )}
    </View>
  );
}
