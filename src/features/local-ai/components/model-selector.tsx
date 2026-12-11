import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { LocalAIDownloadState } from "../../../../modules/plutus-local-ai/src/PlutusLocalAI.types";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { BottomSheet, BottomSheetScrollView } from "@/shared/ui/app-bottom-sheet";
import { AppBottomSheetPortal } from "@/shared/ui/app-bottom-sheet-portal";
import { Text } from "@/shared/ui/app-text";
import { ActionButton } from "@/shared/ui/clerk/button";
import { CheckRing, IconKey, MetricBar } from "@/shared/ui/clerk/controls";
import { SheetGroup } from "@/shared/ui/clerk/sheet";
import { ClerkCard, Keycap, PageIntro } from "@/shared/ui/clerk/surfaces";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { GeminiLogo } from "@/shared/ui/gemini-logo";
import { useBottomSheetInitialPositionFix } from "@/shared/ui/use-bottom-sheet-initial-position-fix";

import { LOCAL_AI_MODELS, type LocalAIModelKey } from "../model-compatibility-policy";
import { ChatGPTConnectionCard } from "./chatgpt-connection-card";
import { useChatGPT } from "../use-chatgpt";

const KEYS: LocalAIModelKey[] = ["E2B", "E4B"];

export function ModelSelector({
  selected, states, busy, error, onClose, onSelect, onDownload, onDelete, onSelectChatGPT,
}: {
  selected: LocalAIModelKey;
  states: Partial<Record<LocalAIModelKey, LocalAIDownloadState>>;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSelect: (key: LocalAIModelKey) => Promise<void>;
  onDownload: (key: LocalAIModelKey) => Promise<void>;
  onDelete: (key: LocalAIModelKey) => Promise<void>;
  onSelectChatGPT: (slug: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const colors = useAppThemeColors();
  const chatgpt = useChatGPT();
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(Platform.OS === "ios");
  const { bindSheet, ...initialPositionFix } =
    useBottomSheetInitialPositionFix(isOpen);
  const opened = useRef(Platform.OS === "ios");
  const openingFrame = useRef<number | null>(null);
  const [info, setInfo] = useState<LocalAIModelKey | null>(null);
  const [deleting, setDeleting] = useState<LocalAIModelKey | null>(null);
  const [pending, setPending] = useState(false);
  const [operationError, setOperationError] = useState("");

  useEffect(() => () => {
    if (openingFrame.current !== null) cancelAnimationFrame(openingFrame.current);
  }, []);

  function openAfterLayout() {
    if (opened.current || openingFrame.current !== null) return;
    openingFrame.current = requestAnimationFrame(() => {
      openingFrame.current = null;
      opened.current = true;
      setIsOpen(true);
    });
  }

  function close() {
    if (pending) return;
    setIsOpen(false);
    onClose();
  }

  async function run(action: () => Promise<void>, closeAfter = false) {
    setPending(true);
    setOperationError("");
    try {
      await action();
      if (closeAfter) {
        setIsOpen(false);
        onClose();
      }
    } catch (cause) {
      setOperationError(String(cause));
    } finally {
      setPending(false);
    }
  }

  const title = deleting
    ? t("localAI.deleteModel")
    : info ? LOCAL_AI_MODELS[info].name : t("localAI.selectModel");

  return (
    <BottomSheet isOpen={isOpen} onOpenChange={(open) => {
      if (!open && opened.current && isOpen) close();
    }}>
      <AppBottomSheetPortal isOpen={isOpen} unstable_accessibilityContainerViewIsModal>
        <BottomSheet.Overlay />
        <BottomSheet.Content
          ref={bindSheet}
          containerStyle={initialPositionFix.containerStyle}
          onChange={initialPositionFix.onChange}
          snapPoints={[info ? "72%" : deleting ? "52%" : "58%"]}
          enableDynamicSizing={false}
          enableOverDrag={false}
          topInset={insets.top}
          contentContainerClassName="h-full px-0 pb-0 pt-2"
          backgroundClassName="rounded-t-[22px] bg-overlay"
          handleIndicatorClassName="h-1 w-9 bg-muted/40"
        >
          <View onLayout={openAfterLayout} className="flex-1">
            <View className="flex-row items-center gap-3 border-b border-border px-5 pb-4 pt-2">
              {(info || deleting) && (
                <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")}
                  onPress={() => { if (deleting) setDeleting(null); else setInfo(null); setOperationError(""); }}
                  className="size-10 items-center justify-center rounded-[10px] border border-border bg-surface">
                  <FilledIcon name="arrow-left" size={18} />
                </Pressable>
              )}
              <BottomSheet.Title>{title}</BottomSheet.Title>
              <View className="flex-1" />
              <IconKey accessibilityLabel={t("localAI.cancel")} icon="close" onPress={close} />
            </View>
            <BottomSheetScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 24 }}>
              {deleting ? (
                <View className="gap-5">
                  <SheetGroup tone="danger">
                    <View className="items-center gap-3 px-5 py-6">
                      <Keycap icon="delete" size={46} tone={colors.danger} />
                      <Text className="text-center" variant="heading">{LOCAL_AI_MODELS[deleting].name}</Text>
                      <Text className="text-center" tone="secondary" variant="body">{t("localAI.deleteModelConfirm")}</Text>
                    </View>
                  </SheetGroup>
                  <View className="gap-2.5">
                    <ActionButton busy={pending} label={t("localAI.deleteModel")} variant="danger"
                      onPress={() => void run(async () => { await onDelete(deleting); setDeleting(null); setInfo(null); })} />
                    <ActionButton label={t("localAI.cancel")} onPress={() => setDeleting(null)} variant="secondary" />
                  </View>
                </View>
              ) : info ? (
                <View className="gap-5">
                  <ClerkCard className="gap-3 p-4">
                    <View className="flex-row items-center gap-3">
                      <Keycap size={44}>
                        <GeminiLogo size={23} />
                      </Keycap>
                      <View className="min-w-0 flex-1">
                        <Text variant="heading">{LOCAL_AI_MODELS[info].name}</Text>
                        <Text tone="secondary" variant="caption">{t(states[info]?.status === "installed" ? "localAI.modelInstalled" : "localAI.modelAvailable")}</Text>
                      </View>
                    </View>
                    <Text variant="body">{t(info === "E2B" ? "localAI.e2bPower" : "localAI.e4bPower")}</Text>
                  </ClerkCard>
                  <View className="gap-2 px-1">
                    <Text variant="cardTitle">{t("localAI.modelInfo")}</Text>
                    <Text tone="secondary" variant="body">{t("localAI.modelDetails")}</Text>
                  </View>
                  {states[info]?.status === "installed" && (
                    <ActionButton disabled={pending || busy} icon="delete" label={t("localAI.manageModel")} onPress={() => setDeleting(info)} size="md" variant="danger-soft" />
                  )}
                </View>
              ) : (
                <View className="gap-4">
                  <ChatGPTConnectionCard compact busy={busy || pending} onSelect={(slug) => run(() => onSelectChatGPT(slug), true)} />
                  <PageIntro title={t("localAI.settings.localModels")} description={t("localAI.chooseModelHint")} />
                  {KEYS.map((key) => {
                    const model = LOCAL_AI_MODELS[key];
                    const state = states[key];
                    const installed = state?.status === "installed";
                    const active = state?.status === "downloading" || state?.status === "paused" || state?.status === "verifying";
                    const selectedInstalled = !chatgpt.selectedModel && selected === key && installed;
                    const progress = Math.round(((state?.received ?? 0) / (state?.total || 1)) * 100);
                    return (
                      <ClerkCard key={key} className="" selected={selectedInstalled}>
                        <View className="flex-row items-center gap-2 p-3.5">
                          <Pressable accessibilityRole="button"
                            accessibilityLabel={`${model.name}, ${t(installed ? "localAI.modelInstalled" : "localAI.modelAvailable")}`}
                            accessibilityState={{ selected: selectedInstalled, disabled: !installed || busy || pending }}
                            disabled={!installed || busy || pending}
                            onPress={() => void run(() => onSelect(key), true)}
                            className="min-h-14 flex-1 flex-row items-center gap-3">
                            <Keycap size={42}>
                              <GeminiLogo size={22} />
                            </Keycap>
                            <View className="min-w-0 flex-1 gap-0.5">
                              <Text variant="cardTitle">{model.name}</Text>
                              <Text tone="secondary" variant="caption">
                                {selectedInstalled ? t("localAI.selectedModel") : installed ? t("localAI.modelInstalled") : active ? `${t("localAI.downloading")} ${progress}%` : t("localAI.modelAvailable")}
                              </Text>
                            </View>
                            {installed && <CheckRing checked={selectedInstalled} />}
                          </Pressable>
                          <IconKey accessibilityLabel={`${t("localAI.modelInfo")}: ${model.name}`} icon="info" onPress={() => setInfo(key)} size={36} iconSize={17} />
                        </View>
                        {!installed && !active && (
                          <View className="px-3.5 pb-3.5">
                            <ActionButton disabled={pending} label={t(state?.status === "failed" ? "localAI.retryDownload" : "localAI.download")} onPress={() => void run(() => onDownload(key))} size="md" variant="secondary" />
                          </View>
                        )}
                        {active && <View className="px-3.5 pb-3.5"><MetricBar value={progress / 100} /></View>}
                      </ClerkCard>
                    );
                  })}
                </View>
              )}
              {!!(operationError || error) && <Text className="pt-4" tone="danger" variant="caption">{operationError || error}</Text>}
            </BottomSheetScrollView>
          </View>
        </BottomSheet.Content>
      </AppBottomSheetPortal>
    </BottomSheet>
  );
}
