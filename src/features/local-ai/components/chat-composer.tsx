import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, TextInput, View, type TextInputInstance } from "react-native";
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
} from "react-native-reanimated";

import { useAppThemeColors } from "@/shared/theme/app-theme";
import { elevation } from "@/shared/theme/elevation";
import { Text } from "@/shared/ui/app-text";
import { ChatGPTLogo } from "@/shared/ui/chatgpt-logo";
import { BevelFill, primaryFill } from "@/shared/ui/clerk/button";
import { IconKey } from "@/shared/ui/clerk/controls";
import { FilledIcon } from "@/shared/ui/filled-icon";
import { GeminiLogo } from "@/shared/ui/gemini-logo";

import { WAVE_BARS } from "../voice/use-voice-input";
import type { VoiceState } from "../voice/voice-state";

function clock(totalSeconds: number) {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

/** Elapsed recording seconds, updated a few times per second. */
function useElapsedSeconds(startedAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt === null
    ? 0
    : Math.max(0, Math.floor((now - startedAt) / 1000));
}

/**
 * A scrolling sound wave from recent microphone levels (newest on the end
 * side); no audio samples are kept in JS.
 */
function SoundWave({ levels, bars }: { levels: number[]; bars: number }) {
  const colors = useAppThemeColors();
  const padded = [
    ...Array(Math.max(0, bars - levels.length)).fill(0),
    ...levels.slice(-bars),
  ];
  return (
    <View
      className="h-9 flex-1 flex-row items-center justify-between"
      style={{ gap: 2 }}
    >
      {padded.map((value, index) => (
        <View
          key={index}
          style={{
            flex: 1,
            maxWidth: 4,
            borderRadius: 2,
            backgroundColor: value > 0 ? colors.danger : colors.border,
            // Speech levels are small; lift them so quiet talk is visible.
            height: 3 + Math.round(Math.min(1, Math.sqrt(value) * 1.6) * 30),
          }}
        />
      ))}
    </View>
  );
}

/** Keyboard height tracked on the UI thread; works with Android edge-to-edge. */
export function useChatKeyboard() {
  return useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });
}

/**
 * A floating message box that rides on top of the software keyboard, so the
 * draft stays visible while typing on both Android and iOS.
 */
export function ChatComposer({
  keyboard,
  bottomInset,
  draft,
  onChangeDraft,
  onSend,
  onOpenCommands,
  modelName,
  provider,
  onOpenModels,
  inputRef,
  voice,
  levels,
  maxSeconds,
  voiceAvailable,
  onStartRecording,
  onStopRecording,
  onCancelRecording,
  ready,
  busy,
  onLayoutHeight,
}: {
  keyboard: ReturnType<typeof useChatKeyboard>;
  bottomInset: number;
  draft: string;
  onChangeDraft: (value: string) => void;
  onSend: () => void;
  /** Opens the "/" menu of everything the assistant can do. */
  onOpenCommands: () => void;
  modelName: string;
  /** Shows the OpenAI mark for ChatGPT models and the Gemini mark for on-device Gemma. */
  provider: "chatgpt" | "gemma";
  onOpenModels: () => void;
  inputRef?: React.RefObject<TextInputInstance | null>;
  voice: VoiceState;
  /** Recent microphone levels (0…1), oldest first. */
  levels: number[];
  /** Recording stops automatically at this length. */
  maxSeconds: number;
  /** False when the loaded engine has no audio backend. */
  voiceAvailable: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  ready: boolean;
  busy: boolean;
  onLayoutHeight: (height: number) => void;
}) {
  const { t } = useTranslation();
  const colors = useAppThemeColors();
  const send = primaryFill(colors);
  const keyFill = colors.isDark ? "#26262e" : "#ffffff";
  const floating = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: -Math.max(keyboard.height.value - bottomInset, 0),
      },
    ],
  }));
  const recording = voice.type === "recording";
  const processing =
    voice.type === "finalizing" ||
    voice.type === "validating_audio" ||
    voice.type === "transcribing" ||
    voice.type === "requesting_permission";
  const elapsed = Math.min(
    useElapsedSeconds(recording ? voice.startedAt : null),
    maxSeconds,
  );
  const nearLimit = maxSeconds - elapsed <= 10;
  const canSend = ready && !busy && !recording && !processing && !!draft.trim();
  const micDisabled = !ready || busy || processing || !voiceAvailable;

  return (
    <Animated.View
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => onLayoutHeight(nativeEvent.layout.height)}
      style={[
        {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: bottomInset + 8,
          paddingHorizontal: 12,
          zIndex: 30,
        },
        floating,
      ]}
    >
      <View
        className="px-2 pb-2 pt-1"
        style={[
          {
            borderRadius: 18,
            borderCurve: "continuous",
            backgroundColor: colors.surface,
          },
          elevation("popover", colors.isDark),
        ]}
      >
        {recording || processing ? (
          recording ? (
            <View
              className="min-h-11 flex-row items-center gap-3 px-3 py-2"
              accessibilityRole="timer"
              accessibilityLabel={t("localAI.recordingTime", {
                elapsed: clock(elapsed),
                limit: clock(maxSeconds),
              })}
            >
              <View className="size-2.5 rounded-full" style={{ backgroundColor: colors.dangerSolid }} />
              <SoundWave levels={levels} bars={WAVE_BARS} />
              <Text
                variant="mono"
                style={{
                  color: nearLimit ? colors.danger : colors.foreground,
                }}
              >
                {`${clock(elapsed)} / ${clock(maxSeconds)}`}
              </Text>
            </View>
          ) : (
            <View className="min-h-11 flex-row items-center gap-3 px-3 py-2.5">
              <ActivityIndicator size="small" />
              <Text className="flex-1" variant="body">
                {voice.type === "transcribing"
                  ? t("localAI.transcribing")
                  : t("localAI.preparingAudio")}
              </Text>
            </View>
          )
        ) : (
          <TextInput
            ref={inputRef}
            accessibilityLabel={t("localAI.messagePlaceholder")}
            placeholder={t("localAI.messagePlaceholder")}
            value={draft}
            onChangeText={(value) => {
              // Typing "/" into an empty box opens the command menu.
              if (value === "/" && !draft) {
                onOpenCommands();
                return;
              }
              onChangeDraft(value);
            }}
            multiline
            editable={ready && !busy}
            className="max-h-32 min-h-11 px-3 py-2.5 font-sans text-[15px] text-foreground"
            placeholderTextColor={colors.muted}
            cursorColor={colors.accent}
            selectionColor={colors.accent}
            textAlignVertical="center"
          />
        )}
        <View className="flex-row items-center gap-2 px-1">
          {!recording && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("localAI.commands.open")}
              onPress={onOpenCommands}
              disabled={!ready || busy || processing}
              hitSlop={6}
              className="size-9 items-center justify-center"
              style={[
                {
                  borderRadius: 9,
                  backgroundColor: keyFill,
                  opacity: !ready || busy || processing ? 0.45 : 1,
                },
                elevation("secondary", colors.isDark),
              ]}
            >
              <Text style={{ fontSize: 15, lineHeight: 20 }} variant="mono">
                /
              </Text>
            </Pressable>
          )}
          {!recording && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("localAI.selectModel")}
              onPress={onOpenModels}
              disabled={busy || processing}
              className="min-h-9 max-w-[52%] flex-row items-center justify-center gap-1.5 ps-2.5 pe-3"
              style={[
                { borderRadius: 9, backgroundColor: keyFill },
                elevation("secondary", colors.isDark),
              ]}
            >
              {provider === "chatgpt" ? <ChatGPTLogo size={16} /> : <GeminiLogo size={16} />}
              <Text
                numberOfLines={1}
                className="shrink"
                variant="chip"
              >
                {modelName}
              </Text>
            </Pressable>
          )}
          <View className="flex-1" />
          {recording ? (
            <>
              <IconKey
                accessibilityLabel={t("localAI.cancelRecording")}
                icon="close"
                onPress={onCancelRecording}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("localAI.stopRecording")}
                onPress={onStopRecording}
                hitSlop={6}
                className="size-10 items-center justify-center"
                style={{
                  borderRadius: 10,
                  backgroundColor: colors.dangerSolid,
                }}
              >
                <FilledIcon name="stop" size={16} color="#ffffff" weight={600} />
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  voiceAvailable
                    ? t("localAI.recordVoice")
                    : t("localAI.voiceNeedsAudioEngine")
                }
                onPress={onStartRecording}
                disabled={micDisabled}
                hitSlop={6}
                className="size-10 items-center justify-center rounded-full"
                style={{ opacity: micDisabled ? 0.4 : 1 }}
              >
                <FilledIcon name="mic-bold" size={20} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("localAI.send")}
                onPress={onSend}
                disabled={!canSend}
                hitSlop={6}
                className="size-10 items-center justify-center overflow-hidden"
                style={[
                  { borderRadius: 10 },
                  canSend
                    ? send.style
                    : { backgroundColor: colors.surfaceTertiary },
                ]}
              >
                {canSend ? (
                  <View
                    className="absolute inset-0 overflow-hidden"
                    style={{ borderRadius: 10 }}
                  >
                    <BevelFill stops={send.stops} />
                  </View>
                ) : null}
                <FilledIcon
                  name="arrow-upward"
                  size={19}
                  color={canSend ? "#ffffff" : colors.muted}
                  weight={600}
                />
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

/** Reserves room at the end of the transcript for the keyboard. */
export function KeyboardSpacer({
  keyboard,
  bottomInset,
  base,
}: {
  keyboard: ReturnType<typeof useChatKeyboard>;
  bottomInset: number;
  base: number;
}) {
  const style = useAnimatedStyle(() => ({
    height: base + Math.max(keyboard.height.value - bottomInset, 0),
  }));
  return <Animated.View style={style} />;
}
