import { Dialog } from "heroui-native";
import { ActionButton } from "@/shared/ui/clerk/button";
import { CheckRing } from "@/shared/ui/clerk/controls";
import { Keycap } from "@/shared/ui/clerk/surfaces";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { Text } from "@/shared/ui/app-text";

/**
 * Leaving the chat frees the model and deletes the conversation. The dialog
 * says so plainly and gives both choices full-width, easy-to-hit buttons.
 */
export function LeaveChatDialog({
  isOpen,
  doNotShowAgain,
  onDoNotShowAgainChange,
  onStay,
  onLeave,
}: {
  isOpen: boolean;
  doNotShowAgain: boolean;
  onDoNotShowAgainChange: (value: boolean) => void;
  onStay: () => void;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const { danger } = useAppThemeColors();
  return (
    <Dialog isOpen={isOpen} onOpenChange={(open) => !open && onStay()}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-5 rounded-[18px] border border-border bg-overlay">
          <View className="items-center gap-3">
            <Keycap icon="delete" size={48} tone={danger} />
            <View className="items-center gap-1.5">
              <Dialog.Title className="text-center font-manrope-bold">
                {t("localAI.exitTitle")}
              </Dialog.Title>
              <Dialog.Description style={{ textAlign: "center" }}>
                {t("localAI.exitDescription")}
              </Dialog.Description>
            </View>
          </View>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: doNotShowAgain }}
            onPress={() => onDoNotShowAgainChange(!doNotShowAgain)}
            className="flex-row items-center gap-3 rounded-xl border border-border bg-surface-secondary px-4 py-3.5"
          >
            <CheckRing checked={doNotShowAgain} />
            <View className="flex-1 gap-0.5">
              <Text variant="bodyMedium">
                {t("localAI.doNotShowAgain")}
              </Text>
              <Text tone="secondary" variant="caption">
                {t("localAI.doNotShowAgainHint")}
              </Text>
            </View>
          </Pressable>

          <View className="gap-2.5">
            <ActionButton label={t("localAI.leave")} onPress={onLeave} variant="danger" />
            <ActionButton label={t("localAI.stay")} onPress={onStay} variant="secondary" />
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}
