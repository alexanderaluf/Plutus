import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { AIChat } from "@/data/model/ai-chat-record";
import { useAppLocalization } from "@/localization/localization-provider";
import { MOTION_DURATION, MOTION_SHAPE } from "@/shared/motion/motion-tokens";
import { withMotion } from "@/shared/motion/with-motion";
import { useAppThemeColors } from "@/shared/theme/app-theme";
import { AIChatIcon } from "@/shared/ui/ai-chat-icon";
import { Text } from "@/shared/ui/app-text";
import { ActionButton } from "@/shared/ui/clerk/button";
import { Keycap } from "@/shared/ui/clerk/surfaces";
import { FilledIcon, type FilledIconName } from "@/shared/ui/filled-icon";

import { ChatHistoryList } from "./chat-history-list";

/** Strip along the start edge where a swipe starts opening the sidebar. */
const OPEN_EDGE = 48;
/** Horizontal travel before a swipe takes over from scrolling. */
const SWIPE_SLOP = 12;
/** Vertical travel that hands the touch back to scrolling. */
const SCROLL_SLOP = 14;
/** How far ahead a release's speed carries the sidebar, in seconds. */
const FLING_PROJECTION = 0.18;

/** 0 = closed, 1 = open; drives the chat card and every sidebar item. */
const SidebarProgress = createContext<SharedValue<number> | null>(null);

/**
 * The chat sidebar from the reference design. The sidebar lies underneath;
 * the whole chat (header, messages and composer) is a card on top that slides
 * aside, rounding its corners and gaining a hairline ring. A swipe from the
 * start edge (or the menu button) opens it and the card follows the finger; a
 * swipe back, a tap on the card or back closes it. RTL mirrors everything.
 */
export function ChatSidebarLayout({
  open,
  onOpenChange,
  enabled = true,
  panel,
  children,
}: PropsWithChildren<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether a swipe may open the sidebar. */
  enabled?: boolean;
  panel: ReactNode;
}>) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const { isRTL } = useAppLocalization();
  const { width: screenWidth } = useWindowDimensions();
  const panelWidth = Math.min(360, Math.round(screenWidth * 0.82));
  // Physical direction the card moves to open: right in LTR, left in RTL.
  const sign = isRTL ? -1 : 1;
  const progress = useSharedValue(open ? 1 : 0);
  const dragStart = useSharedValue(0);
  const openRef = useRef(open);
  openRef.current = open;
  // The last change came from a finger, which already animates the card.
  const settledByGesture = useRef(false);
  // While the sidebar is open or moving, the card wears its rounded corners
  // and ring. They are switched, not animated: re-clipping a full-screen card
  // on every frame is costly on weak phones, and the corners only show once
  // the card has moved away from the screen's edges.
  const [engaged, setEngaged] = useState(open);
  if (open && !engaged) setEngaged(true);
  const release = (closed: boolean) => {
    if (closed && !openRef.current) setEngaged(false);
  };

  useEffect(() => {
    if (open) Keyboard.dismiss();
    if (settledByGesture.current) {
      settledByGesture.current = false;
      return;
    }
    // Stall-proof: a busy UI thread pauses the card instead of skipping it.
    progress.set(
      withMotion(open ? 1 : 0, MOTION_DURATION.sidebar, (finished) => {
        "worklet";
        if (finished && !open) runOnJS(release)(true);
      }),
    );
    // `release` reads the latest state through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, progress]);

  // Back closes the sidebar before it leaves the chat.
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onOpenChange(false);
        return true;
      },
    );
    return () => subscription.remove();
  }, [open, onOpenChange]);

  const settle = (nextOpen: boolean) => {
    if (nextOpen === openRef.current) return;
    settledByGesture.current = true;
    onOpenChange(nextOpen);
  };

  const pan = usePanGesture({
    enabled: open || enabled,
    // Closed: only a swipe from the start edge opens. Open: a swipe anywhere
    // closes.
    hitSlop: open
      ? undefined
      : isRTL
        ? { right: 0, width: OPEN_EDGE }
        : { left: 0, width: OPEN_EDGE },
    activeOffsetX: (open ? -SWIPE_SLOP : SWIPE_SLOP) * sign,
    failOffsetY: [-SCROLL_SLOP, SCROLL_SLOP],
    onActivate: () => {
      "worklet";
      cancelAnimation(progress);
      dragStart.set(progress.get());
      runOnJS(setEngaged)(true);
    },
    onUpdate: (event) => {
      "worklet";
      const next = dragStart.get() + (sign * event.translationX) / panelWidth;
      progress.set(Math.min(1, Math.max(0, next)));
    },
    onDeactivate: (event) => {
      "worklet";
      const velocity = (sign * event.velocityX) / panelWidth;
      const projected = progress.get() + velocity * FLING_PROJECTION;
      const target = projected > 0.5 ? 1 : 0;
      // A critically damped spring picks up the finger's speed and lands
      // softly, without overshoot.
      // (Springs advance at most 64 ms per frame, so they are stall-proof too.)
      progress.set(
        withSpring(
          target,
          {
            duration: MOTION_DURATION.sidebar,
            dampingRatio: 1,
            velocity,
            reduceMotion: ReduceMotion.System,
          },
          (finished) => {
            "worklet";
            if (finished && target === 0) runOnJS(release)(true);
          },
        ),
      );
      runOnJS(settle)(target === 1);
    },
  });

  // Only a transform and an opacity change per frame: both are composited
  // without re-layout or redraw.
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sign * panelWidth * progress.get() }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.get() * 2),
  }));
  const corners = { borderRadius: engaged ? MOTION_SHAPE.sidebarRadius : 0 };

  return (
    <GestureDetector gesture={pan}>
      <View style={[styles.root, { backgroundColor: theme.shell }]}>
        <View
          // Hidden from accessibility while the chat covers it.
          accessibilityElementsHidden={!open}
          collapsable={false}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
          style={[styles.panel, { width: panelWidth }]}
        >
          <SidebarProgress.Provider value={progress}>
            {panel}
          </SidebarProgress.Provider>
        </View>
        <Animated.View
          style={[
            styles.card,
            { backgroundColor: theme.background },
            corners,
            cardStyle,
          ]}
        >
          {children}
          {open ? (
            <Pressable
              accessibilityLabel={t("localAI.sidebar.close")}
              accessibilityRole="button"
              onPress={() => onOpenChange(false)}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          {engaged ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ring,
                { borderColor: theme.border },
                corners,
                ringStyle,
              ]}
            />
          ) : null}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/**
 * One block of the sidebar. Blocks fade in and drift into place one after
 * another as the sidebar opens, and leave in reverse as it closes. It follows
 * the sidebar's progress, so it tracks a swipe too.
 */
function SidebarItem({
  index,
  style,
  children,
}: PropsWithChildren<{ index: number; style?: StyleProp<ViewStyle> }>) {
  const progress = useContext(SidebarProgress);
  const { isRTL } = useAppLocalization();
  const drift = (isRTL ? 1 : -1) * MOTION_SHAPE.sidebarParallax;
  const animatedStyle = useAnimatedStyle(() => {
    const p = progress?.get() ?? 1;
    const start = 0.2 + index * MOTION_SHAPE.sidebarItemLag;
    const local = Math.min(1, Math.max(0, (p - start) / 0.5));
    // Ease out the drift, so items settle gently.
    const eased = 1 - (1 - local) * (1 - local);
    return {
      opacity: local,
      transform: [{ translateX: drift * (1 - eased) }],
    };
  });
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

function SidebarRow({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: FilledIconName;
  title: string;
  detail?: string;
  onPress: () => void;
}) {
  const theme = useAppThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-xl px-3 py-2.5"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? theme.surfaceSecondary : "transparent",
      })}
    >
      <Keycap icon={icon} size={34} />
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} variant="bodyMedium">
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={1} tone="secondary" variant="caption">
            {detail}
          </Text>
        ) : null}
      </View>
      <FilledIcon name="chevron-right" size={16} tone="muted" />
    </Pressable>
  );
}

/**
 * What the sidebar holds. ChatGPT chats are saved, so it lists them; chats
 * with the on-device model are not, so it explains that instead. Both modes
 * offer a new chat, the model choice and AI settings.
 */
export function ChatSidebarPanel({
  open,
  cloud,
  busy,
  chats,
  activeId,
  modelLabel,
  onNewChat,
  onOpenChat,
  onRename,
  onTogglePin,
  onDelete,
  onOpenModels,
  onOpenSettings,
}: {
  open: boolean;
  cloud: boolean;
  busy: boolean;
  chats: AIChat[];
  activeId: string | null;
  modelLabel: string;
  onNewChat: () => void;
  onOpenChat: (chat: AIChat) => void;
  onRename: (chat: AIChat, title: string) => Promise<void>;
  onTogglePin: (chat: AIChat) => Promise<void>;
  onDelete: (chat: AIChat) => Promise<void>;
  onOpenModels: () => void;
  onOpenSettings: () => void;
}) {
  const { t } = useTranslation();
  const theme = useAppThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 10,
      }}
    >
      <SidebarItem index={0}>
        <View className="flex-row items-center gap-2.5 px-4 pb-4">
          <AIChatIcon color={theme.accent} size={22} />
          <Text
            accessibilityRole="header"
            className="min-w-0 flex-1"
            numberOfLines={1}
            style={{ fontSize: 20, lineHeight: 26 }}
            variant="heading"
          >
            {t("localAI.title")}
          </Text>
        </View>
      </SidebarItem>
      <SidebarItem index={1}>
        <View className="px-3 pb-3">
          <ActionButton
            disabled={busy}
            icon="new-chat"
            label={t("localAI.newChat")}
            onPress={onNewChat}
            size="md"
            variant="secondary"
          />
        </View>
      </SidebarItem>
      <SidebarItem index={2} style={styles.fill}>
        {cloud ? (
          <ScrollView
            contentContainerClassName="px-2 pb-4"
            keyboardShouldPersistTaps="handled"
          >
            <ChatHistoryList
              open={open}
              chats={chats}
              activeId={activeId}
              onOpenChat={onOpenChat}
              onRename={onRename}
              onTogglePin={onTogglePin}
              onDelete={onDelete}
            />
          </ScrollView>
        ) : (
          <Text
            className="px-4 pt-1"
            style={{ lineHeight: 19 }}
            tone="secondary"
            variant="caption"
          >
            {t("localAI.sidebar.localNote")}
          </Text>
        )}
      </SidebarItem>
      <SidebarItem index={3}>
        <View className="gap-0.5 px-2 pt-2">
          <SidebarRow
            detail={modelLabel}
            icon="smart-toy"
            onPress={onOpenModels}
            title={t("localAI.selectModel")}
          />
          <SidebarRow
            icon="tune"
            onPress={onOpenSettings}
            title={t("localAI.sidebar.settings")}
          />
        </View>
      </SidebarItem>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: { position: "absolute", top: 0, bottom: 0, start: 0 },
  card: { flex: 1, overflow: "hidden" },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 1 },
  fill: { flex: 1 },
});
