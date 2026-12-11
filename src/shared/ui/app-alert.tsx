import { useEffect, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import InfoIcon from "lucide-react-native/icons/info";
import WarningIcon from "lucide-react-native/icons/triangle-alert";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  type AlertButton,
  type AlertOptions,
} from "react-native";

import { i18n } from "@/localization/i18n";
import { CHARCOAL_BEVEL, CLERK_PALETTE, DANGER_BEVEL } from "@/shared/theme/clerk-palette";
import { elevation } from "@/shared/theme/elevation";
import { AppModal } from "./app-modal";

type AlertRequest = {
  title: string;
  message?: string;
  buttons?: AlertButton[];
  options?: AlertOptions;
};

const pending: AlertRequest[] = [];
let wakeHost: (() => void) | null = null;

/** Same call shape as Alert.alert; iOS still delegates to the native alert. */
export const AppAlert = {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions,
  ) {
    if (Platform.OS !== "android") {
      Alert.alert(title, message, buttons, options);
      return;
    }
    pending.push({ title, message, buttons, options });
    wakeHost?.();
  },
};

/**
 * Mounted above the storage boundary so even recovery errors can show the
 * Android dialog. Requests are transient UI state and never persisted.
 */
export function AppAlertHost() {
  const [request, setRequest] = useState<AlertRequest | null>(null);
  const dark = useColorScheme() === "dark";
  // Constants, not theme variables: the host sits above every provider.
  const palette = CLERK_PALETTE[dark ? "dark" : "light"];

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const wake = () => setRequest((current) => current ?? pending.shift() ?? null);
    wakeHost = wake;
    wake();
    return () => {
      if (wakeHost === wake) wakeHost = null;
    };
  }, []);

  if (Platform.OS !== "android") return null;

  function next(onPress?: AlertButton["onPress"]) {
    setRequest(pending.shift() ?? null);
    onPress?.();
    // An action may synchronously enqueue another alert.
    wakeHost?.();
  }

  function dismiss() {
    if (!request?.options?.cancelable) return;
    const onDismiss = request.options.onDismiss;
    setRequest(pending.shift() ?? null);
    onDismiss?.();
    wakeHost?.();
  }

  const buttons = request?.buttons?.length
    ? request.buttons
    : [{ text: i18n.t("common.okay") }];
  const actions = buttons.filter((button) => button.style !== "cancel");
  const cancels = buttons.filter((button) => button.style === "cancel");
  const destructive = actions.some((button) => button.style === "destructive");

  return (
    <AppModal
      visible={!!request}
      presentation="dialog"
      dismissable={!!request?.options?.cancelable}
      backdropLabel={i18n.t("common.cancel")}
      onRequestClose={dismiss}
    >
      {request && (
        <View style={{ padding: 20, gap: 18 }}>
          <View style={{ flexDirection: "row", gap: 14 }}>
            <View
              style={{
                width: 42,
                height: 42,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
                borderWidth: 1,
                borderColor: destructive
                  ? `${palette.danger}44`
                  : palette.border,
                backgroundColor: destructive
                  ? `${palette.danger}1a`
                  : palette.surfaceSecondary,
              }}
            >
              {destructive ? (
                <WarningIcon color={palette.danger} size={20} />
              ) : (
                <InfoIcon color={palette.foreground} size={20} />
              )}
            </View>
            <View style={{ flex: 1, gap: 5, paddingTop: 1 }}>
              <Text
                accessibilityRole="header"
                style={{
                  color: palette.foreground,
                  fontFamily: "Geist_700Bold",
                  fontSize: 18,
                  letterSpacing: -0.3,
                  lineHeight: 23,
                }}
              >
                {request.title}
              </Text>
              {!!request.message && (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={{ maxHeight: 260 }}
                  contentContainerStyle={{ paddingBottom: 2 }}
                >
                  <Text
                    selectable
                    style={{
                      color: palette.foregroundSecondary,
                      fontFamily: "Geist_400Regular",
                      fontSize: 14,
                      lineHeight: 20,
                    }}
                  >
                    {request.message}
                  </Text>
                </ScrollView>
              )}
            </View>
          </View>
          <View style={{ gap: 10 }}>
            {actions.map((button, index) => (
              <AlertAction
                key={`${index}-${button.text ?? ""}`}
                dark={dark}
                kind={button.style === "destructive" ? "danger" : "primary"}
                label={button.text ?? i18n.t("common.okay")}
                onPress={() => next(button.onPress)}
              />
            ))}
            {cancels.map((button, index) => (
              <AlertAction
                key={`cancel-${index}-${button.text ?? ""}`}
                dark={dark}
                kind="secondary"
                label={button.text ?? i18n.t("common.cancel")}
                onPress={() => next(button.onPress)}
              />
            ))}
          </View>
        </View>
      )}
    </AppModal>
  );
}

/** A Clerk beveled button that needs no theme provider. */
function AlertAction({
  dark,
  kind,
  label,
  onPress,
}: {
  dark: boolean;
  kind: "primary" | "secondary" | "danger";
  label: string;
  onPress: () => void;
}) {
  const stops =
    kind === "danger"
      ? DANGER_BEVEL
      : kind === "primary"
        ? dark
          ? (["#7b5aff", "#633ef5"] as const)
          : CHARCOAL_BEVEL
        : dark
          ? (["#464752", "#32333c"] as const)
          : (["#ffffff", "#f4f4f6"] as const);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 46,
          borderRadius: 10,
          backgroundColor: stops[1],
          opacity: pressed ? 0.88 : 1,
        },
        elevation(
          kind === "secondary"
            ? "secondary"
            : kind === "danger" || dark
              ? "button"
              : "primary",
          dark,
        ),
      ]}
    >
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 10,
          overflow: "hidden",
          paddingHorizontal: 16,
          paddingVertical: 10,
        }}
      >
        <LinearGradient
          colors={[stops[0], stops[1]]}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <Text
          style={{
            color:
              kind === "secondary" && !dark ? "#131316" : "#ffffff",
            fontFamily: "Geist_500Medium",
            fontSize: 14.5,
            textAlign: "center",
          }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
