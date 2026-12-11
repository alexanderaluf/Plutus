import { AppAlert } from "@/shared/ui/app-alert";
import { haptics } from "@/shared/lib/haptics";
import { Button } from "@/shared/ui/clerk/button";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Text } from "@/shared/ui/app-text";

import {
    commitStagedAttachments,
    discardStagedAttachments,
    stageAttachments,
} from "@/data/attachments/attachment-store";
import {
  pickAndImportBackup,
  saveBackup,
  shareBackup,
  type BackupFormat,
  type ImportedBackup,
} from "@/data/backup/backup-service";
import { useLocalData } from "@/data/local-data-provider";
import { getDocumentWindowState } from "@/data/database/month-index";
import { BACKUP_COLLECTION_KEYS } from "@/data/model/backup-document";
import { cloneBackupDocument } from "@/data/model/normalize-backup";
import { ListRow } from "@/shared/ui/clerk/controls";
import {
  ClerkCard,
  Hairline,
  Keycap,
  TrayCard,
} from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

type FormatOptionProps = {
  format: BackupFormat;
  icon: FilledIconName;
  label: string;
  description: string;
  isDisabled: boolean;
  isSelected: boolean;
  onSelect: (format: BackupFormat) => void;
};

function FormatOption({
  format,
  icon,
  label,
  description,
  isDisabled,
  isSelected,
  onSelect,
}: FormatOptionProps) {
  return (
    <ListRow
      disabled={isDisabled}
      icon={icon}
      onPress={() => onSelect(format)}
      selected={isSelected}
      subtitle={description}
      title={label}
    />
  );
}

function confirmRestore(imported: ImportedBackup, t: TFunction) {
  return new Promise<boolean>((resolve) => {
    if (imported.format === "csv") {
      resolve(true);
      return;
    }

    AppAlert.alert(
      t("backup.restoreTitle"),
      t("backup.restoreDescription"),
      [
        {
          text: t("backup.cancel"),
          style: "cancel",
          onPress: () => resolve(false),
        },
        {
          text: t("backup.restore"),
          style: "destructive",
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function BackupManagement() {
  const { t, i18n } = useTranslation();
  const { document, loadFullDocument, replaceDocument } = useLocalData();
  const [selectedFormat, setSelectedFormat] =
    useState<BackupFormat>("zip");
  const [busyAction, setBusyAction] = useState<
    "save" | "share" | "restore" | null
  >(null);
  const isBusy = busyAction !== null;
  const windowState = getDocumentWindowState(document);
  const recordCount = BACKUP_COLLECTION_KEYS.reduce(
    (total, collection) =>
      total +
      (collection === "transactions" && windowState
        ? windowState.totalTransactionCount
        : document[collection].length),
    0,
  );
  const numberFormatter = new Intl.NumberFormat(
    i18n.resolvedLanguage ?? i18n.language,
  );

  async function handleExport(destination: "save" | "share") {
    try {
      setBusyAction(destination);
      const canonical = loadFullDocument ? await loadFullDocument() : document;
      if (destination === "save") {
        const saved = await saveBackup(canonical, selectedFormat);
        if (saved) {
          AppAlert.alert(t("backup.savedTitle"), t("backup.savedDescription"));
        }
      } else {
        await shareBackup(canonical, selectedFormat);
      }
    } catch (error) {
      AppAlert.alert(
        t("backup.exportFailed"),
        getErrorMessage(error, t("backup.unexpectedError")),
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleImport() {
    try {
      setBusyAction("restore");
      const canonical = loadFullDocument ? await loadFullDocument() : document;
      const imported = await pickAndImportBackup(canonical);
      if (!imported || !(await confirmRestore(imported, t))) return;

      if (imported.format !== "csv") {
        const previousDocument = cloneBackupDocument(canonical);
        stageAttachments(imported.attachments ?? []);
        try {
          await replaceDocument(imported.document);
          commitStagedAttachments();
        } catch (error) {
          discardStagedAttachments();
          await replaceDocument(previousDocument);
          throw error;
        }
      } else {
        await replaceDocument(imported.document);
      }
      haptics.commit();
      AppAlert.alert(
        t("backup.importComplete"),
        imported.format === "csv"
          ? t("backup.csvImportComplete")
          : t("backup.restoreComplete"),
      );
    } catch (error) {
      AppAlert.alert(
        t("backup.importFailed"),
        getErrorMessage(error, t("backup.unexpectedError")),
      );
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <View className="gap-4">
      <TrayCard
        footer={
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text tone="secondary" variant="monoSm">
              {t("backup.localRecords", {
                count: recordCount,
                formattedCount: numberFormatter.format(recordCount),
              })}
            </Text>
            <Text tone="secondary" variant="monoSm">
              {t("backup.attachments", {
                count: document._local.attachments.length,
                formattedCount: numberFormatter.format(
                  document._local.attachments.length,
                ),
              })}
            </Text>
          </View>
        }
      >
        <View accessibilityRole="radiogroup">
          <FormatOption
            description={t("backup.actions.exportZipDescription")}
            format="zip"
            icon="folder-zip"
            isDisabled={isBusy}
            isSelected={selectedFormat === "zip"}
            label={t("backup.formats.zip")}
            onSelect={setSelectedFormat}
          />
          <Hairline inset={62} />
          <FormatOption
            description={t("backup.actions.exportJsonDescription")}
            format="json"
            icon="code-json"
            isDisabled={isBusy}
            isSelected={selectedFormat === "json"}
            label={t("backup.formats.json")}
            onSelect={setSelectedFormat}
          />
          <Hairline inset={62} />
          <FormatOption
            description={t("backup.actions.exportCsvDescription")}
            format="csv"
            icon="file-delimited"
            isDisabled={isBusy}
            isSelected={selectedFormat === "csv"}
            label={t("backup.formats.csv")}
            onSelect={setSelectedFormat}
          />
        </View>
      </TrayCard>

      <View className="flex-row gap-3">
        <Button
          className="flex-1"
          isDisabled={isBusy}
          onPress={() => void handleExport("save")}
          variant="primary"
        >
          <FilledIcon color="#ffffff" name="save" size={16} />
          <Button.Label>
            {busyAction === "save"
              ? t("backup.actions.saving")
              : t("backup.actions.save")}
          </Button.Label>
        </Button>
        <Button
          className="flex-1"
          isDisabled={isBusy}
          onPress={() => void handleExport("share")}
          variant="secondary"
        >
          <FilledIcon name="arrow-top-right" size={16} />
          <Button.Label>
            {busyAction === "share"
              ? t("backup.actions.sharing")
              : t("backup.actions.share")}
          </Button.Label>
        </Button>
      </View>

      <ClerkCard className="gap-3 p-4">
        <View className="flex-row items-center gap-3">
          <Keycap icon="database-import" />
          <View className="min-w-0 flex-1">
            <Text variant="cardTitle">{t("backup.restoreSection")}</Text>
            <Text style={{ fontSize: 12.5 }} tone="secondary" variant="caption">
              {t("backup.actions.importDescription")}
            </Text>
          </View>
        </View>
        <Button
          isDisabled={isBusy}
          onPress={() => void handleImport()}
          variant="outline"
        >
          <FilledIcon name="database-import" size={16} />
          <Button.Label>
            {busyAction === "restore"
              ? t("backup.actions.restoring")
              : t("backup.actions.import")}
          </Button.Label>
        </Button>
      </ClerkCard>
    </View>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
