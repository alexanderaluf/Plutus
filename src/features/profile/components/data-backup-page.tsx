import { EdgeToEdgeScrollView } from "@/shared/ui/edge-to-edge-layout";
import { useTranslation } from "react-i18next";
import { PageIntro } from "@/shared/ui/clerk/surfaces";

import { BackupManagement } from "./backup-management";

export function DataBackupPage() {
  const { t } = useTranslation();

  return (
    <EdgeToEdgeScrollView
      entrance
      className="flex-1"
      contentContainerClassName="gap-5 px-4 pt-4"
      contentContainerStyle={{ paddingBottom: 32 }}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
    >
      <PageIntro
        description={t("backup.pageDescription")}
        title={t("backup.exportSection")}
      />
      <BackupManagement />
    </EdgeToEdgeScrollView>
  );
}
