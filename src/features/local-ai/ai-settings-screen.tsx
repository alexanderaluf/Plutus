import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, View } from "react-native";
import { useLocalData } from "@/data/local-data-provider";
import { ProfileScreenHeader } from "@/features/profile/components/profile-screen-header";
import { AppAlert } from "@/shared/ui/app-alert";
import { haptics } from "@/shared/lib/haptics";
import { Text } from "@/shared/ui/app-text";
import { EdgeToEdgeLayout, EdgeToEdgeScrollView } from "@/shared/ui/edge-to-edge-layout";
import { ActionButton } from "@/shared/ui/clerk/button";
import { CheckRing, MetricBar } from "@/shared/ui/clerk/controls";
import { ClerkCard, Keycap, PageIntro } from "@/shared/ui/clerk/surfaces";
import { GeminiLogo } from "@/shared/ui/gemini-logo";
import { ChatGPTConnectionCard } from "./components/chatgpt-connection-card";
import { checkLocalAICompatibility } from "./model-compatibility";
import { LOCAL_AI_MODELS, type LocalAIModelKey } from "./model-compatibility-policy";
import { useModelDownload } from "./use-model-download";
import { useChatGPT } from "./use-chatgpt";
import nativeAI from "../../../modules/plutus-local-ai/src/PlutusLocalAIModule";

export function AISettingsScreen() {
  const { t } = useTranslation();
  const { document, updateDocument } = useLocalData();
  const selected = document._local.aiModelKey;
  const download = useModelDownload(selected);
  const chatgpt = useChatGPT();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    if (pending) return;
    setPending(true); setError("");
    try { await action(); } catch (cause) { setError(String(cause)); }
    finally { setPending(false); }
  }
  async function install(key: LocalAIModelKey) {
    if (!nativeAI) throw new Error(t("localAI.runtimeUnavailable"));
    const result = await checkLocalAICompatibility(key);
    if (result.isExpoGo) throw new Error(t("localAI.expoGoUnavailable"));
    if (result.reasons.length) throw new Error(result.reasons.map((reason) => t(`localAI.reasons.${reason}`)).join(" "));
    await download.start(key);
  }
  const remove = (key: LocalAIModelKey) => AppAlert.alert(t("localAI.deleteModel"), t("localAI.deleteModelConfirm"), [
    { text: t("localAI.cancel"), style: "cancel" },
    { text: t("localAI.deleteModel"), style: "destructive", onPress: () => void run(async () => {
      await download.remove(key);
      haptics.destructive();
      const other = key === "E2B" ? "E4B" : "E2B";
      if (selected === key && download.states[other]?.status === "installed") {
        await updateDocument((current) => ({ ...current, _local: { ...current._local, aiModelKey: other } }));
      }
    }) },
  ]);
  return (
    <EdgeToEdgeLayout header={<ProfileScreenHeader title={t("localAI.settings.title")} />}>
      <EdgeToEdgeScrollView
      entrance className="flex-1" contentContainerClassName="gap-5 px-4 pt-4" contentContainerStyle={{ paddingBottom: 32 }}>
        <Text className="px-1" tone="secondary" variant="body">{t("localAI.settings.description")}</Text>
        <ChatGPTConnectionCard settings busy={pending} />
        <View className="gap-3">
          <PageIntro title={t("localAI.settings.localModels")} description={t("localAI.settings.localDescription")} />
          {(Object.keys(LOCAL_AI_MODELS) as LocalAIModelKey[]).map((key) => {
            const model = LOCAL_AI_MODELS[key];
            const state = download.states[key];
            const installed = state?.status === "installed";
            const transferring = state && ["downloading", "paused", "verifying"].includes(state.status);
            const chosen = installed && selected === key && !chatgpt.selectedModel;
            const progress = Math.min(100, Math.round((state?.received ?? 0) / (state?.total || 1) * 100));
            return (
              <ClerkCard key={key} className="gap-3 p-4" selected={!!chosen}>
                <View className="flex-row items-center gap-3">
                  <Keycap size={42}><GeminiLogo size={22} /></Keycap>
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text variant="cardTitle">{model.name}</Text>
                    <Text tone="secondary" variant="caption">{(model.sizeBytes / 1_000_000_000).toFixed(1)} GB · {t(chosen ? "localAI.selectedModel" : installed ? "localAI.modelInstalled" : "localAI.modelAvailable")}</Text>
                  </View>
                  {chosen && <CheckRing checked />}
                </View>
                <Text tone="secondary" variant="caption">{t(key === "E2B" ? "localAI.e2bPower" : "localAI.e4bPower")}</Text>
                {!state && nativeAI && <ActivityIndicator />}
                {transferring && <>
                  <Text tone="secondary" variant="captionMedium">{t(state.status === "verifying" ? "localAI.verifying" : state.status === "paused" ? "localAI.downloadPaused" : "localAI.downloading")} {progress}%</Text>
                  <MetricBar value={progress / 100} />
                  <Text tone="secondary" variant="caption">{t("localAI.backgroundDownload")}</Text>
                </>}
                {!!state?.error && <Text tone="danger" variant="caption">{state.error}</Text>}
                {installed ? <View className="flex-row gap-3">
                  <ActionButton disabled={pending || !!chosen} label={t(chosen ? "localAI.selectedModel" : "localAI.settings.useModel")} onPress={() => void run(async () => {
                    await updateDocument((current) => ({ ...current, _local: { ...current._local, aiModelKey: key } }));
                    await chatgpt.selectModel(null);
                    haptics.commit();
                  })} size="md" style={{ flex: 1 }} />
                  <ActionButton disabled={pending} label={t("localAI.deleteModel")} onPress={() => remove(key)} size="md" variant="danger-soft" />
                </View> : transferring ? <ActionButton disabled={pending} label={t("localAI.settings.cancelDownload")} onPress={() => remove(key)} size="md" variant="danger-soft" />
                  : <ActionButton disabled={pending || !nativeAI || !state} label={t(state?.status === "failed" ? "localAI.retryDownload" : "localAI.download")} onPress={() => void run(() => install(key))} size="md" />}
              </ClerkCard>
            );
          })}
        </View>
        {!!(error || download.error) && <Text accessibilityRole="alert" tone="danger" variant="caption">{error || download.error}</Text>}
      </EdgeToEdgeScrollView>
    </EdgeToEdgeLayout>
  );
}
