import { ActivityIndicator, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Text } from "@/shared/ui/app-text";
import { ActionButton, BevelFill, primaryFill } from "@/shared/ui/clerk/button";
import { ListRow } from "@/shared/ui/clerk/controls";
import { SheetGroup } from "@/shared/ui/clerk/sheet";
import { ClerkCard, Hairline, Keycap } from "@/shared/ui/clerk/surfaces";
import { ChatGPTLogo } from "@/shared/ui/chatgpt-logo";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { useChatGPT } from "../use-chatgpt";

export function ChatGPTConnectionCard({ busy = false, settings = false, compact = false, onSelect }: {
  busy?: boolean; settings?: boolean; compact?: boolean; onSelect?: (slug: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const colors = useAppThemeColors();
  const chatgpt = useChatGPT();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function select(slug: string) {
    setPending(true); setError("");
    try { await (onSelect ? onSelect(slug) : chatgpt.selectModel(slug)); }
    catch { setError(t("localAI.chatgpt.errors.storage")); }
    finally { setPending(false); }
  }
  const primary = primaryFill(colors);
  const disabled = busy || pending || chatgpt.connecting || chatgpt.disconnecting || !chatgpt.hydrated;
  return (
    <ClerkCard className="gap-3 p-4">
      <View className="flex-row items-center gap-3">
        <Keycap size={42}>
          <ChatGPTLogo size={23} />
        </Keycap>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="heading">ChatGPT</Text>
          <Text tone="secondary" variant="caption">{chatgpt.connected ? chatgpt.email || t("localAI.chatgpt.connected") : t("localAI.chatgpt.description")}</Text>
        </View>
      </View>
      {!compact && <>
        <Text tone="secondary" variant="caption">{t(chatgpt.planEnabled ? "localAI.chatgpt.planEnabled" : "localAI.chatgpt.eligibility")}</Text>
        <Text tone="secondary" variant="caption">{t("localAI.chatgpt.privacy")}</Text>
      </>}
      {!chatgpt.connected || !chatgpt.planEnabled ? (
        <Pressable accessibilityRole="button" disabled={disabled}
          onPress={() => chatgpt.connect(chatgpt.activeClientId ?? chatgpt.accounts[0]?.clientId)}
          className="min-h-[50px] flex-row items-center justify-center gap-2.5 px-4" style={[{ borderRadius: 10, opacity: disabled ? 0.5 : 1 }, primary.style]}>
          <View className="absolute inset-0 overflow-hidden" style={{ borderRadius: 10 }}><BevelFill stops={primary.stops} /></View>
          <ChatGPTLogo size={19} color="#ffffff" />
          <Text style={{ color: "#ffffff", fontSize: 15.5, lineHeight: 20 }} variant="button">{t(chatgpt.connecting ? "localAI.chatgpt.connecting" : "localAI.chatgpt.continue")}</Text>
        </Pressable>
      ) : null}
      {chatgpt.connecting && (
        <ActionButton label={t("localAI.cancel")} onPress={() => void chatgpt.cancel().catch(() => undefined)} size="md" variant="secondary" />
      )}
      {chatgpt.planEnabled && (
        <>
          {chatgpt.loadingModels && <ActivityIndicator accessibilityLabel={t("localAI.chatgpt.loadingModels")} />}
          {chatgpt.models.length > 0 && (
            <SheetGroup>
              {chatgpt.models.map((model, index) => (
                <View key={model.slug}>
                  {index > 0 && <Hairline inset={14} />}
                  <ListRow
                    disabled={disabled}
                    onPress={() => void select(model.slug)}
                    selected={chatgpt.selectedModel === model.slug}
                    title={model.display_name}
                  />
                </View>
              ))}
            </SheetGroup>
          )}
          <View className="flex-row gap-2">
            {!chatgpt.loadingModels && (
              <ActionButton disabled={disabled} label={t("localAI.chatgpt.refreshModels")} onPress={() => void chatgpt.refreshModels()} size="sm" style={{ flex: 1 }} variant="secondary" />
            )}
            <ActionButton label={t("localAI.chatgpt.manageUsage")} onPress={chatgpt.manageUsage} size="sm" style={{ flex: 1 }} variant="secondary" />
          </View>
        </>
      )}
      {settings && chatgpt.accounts.length > 0 && !chatgpt.connecting && (
        <View className="gap-2">
          <SheetGroup>
            {chatgpt.accounts.map((account) => (
              <View key={account.clientId}>
                <ListRow disabled={disabled} icon="account" onPress={() => chatgpt.connect(account.clientId)} title={account.label} subtitle={t("localAI.chatgpt.reconnect")} />
                <Hairline inset={60} />
              </View>
            ))}
            <ListRow disabled={disabled} icon="plus" onPress={() => chatgpt.connect()} title={t("localAI.chatgpt.otherAccount")} />
          </SheetGroup>
        </View>
      )}
      {settings && chatgpt.connected && (
        <ActionButton disabled={disabled} label={t("localAI.chatgpt.disconnect")} onPress={chatgpt.disconnect} size="md" variant="danger-soft" />
      )}
      {!!(chatgpt.errorMessage || error) && <Text accessibilityRole="alert" tone="danger" variant="caption">{error || chatgpt.errorMessage}</Text>}
      {/usage_limit_exceeded/.test(chatgpt.error) && <ActionButton label={t("localAI.chatgpt.manageUsage")} onPress={chatgpt.manageUsage} size="md" />}
    </ClerkCard>
  );
}
