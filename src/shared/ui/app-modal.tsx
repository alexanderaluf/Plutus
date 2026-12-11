import { KeyboardAvoidingView, Modal, Pressable, useColorScheme, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CLERK_PALETTE } from "@/shared/theme/clerk-palette";

import type { AppModalProps } from "./app-modal.types";

/**
 * One Android presentation surface for dialogs, sheets, and full-screen pickers.
 * The native Modal provides focus, back handling, and a separate window; all
 * visible chrome is drawn here rather than by Android's system alert UI.
 */
export function AppModal({
  children,
  presentation = "dialog",
  dismissable = true,
  backdropLabel = "Dismiss",
  sheetHeight = "82%",
  onRequestClose,
  visible,
  ...props
}: AppModalProps) {
  const insets = useSafeAreaInsets();
  const dark = useColorScheme() === "dark";
  // Constants, not theme variables: this also renders outside the providers.
  const palette = CLERK_PALETTE[dark ? "dark" : "light"];
  const surface = palette.overlay;
  const border = palette.border;
  const backdrop = dark ? palette.backdrop : "rgba(19, 19, 22, 0.44)";
  const fullScreen = presentation === "fullScreen";
  const sheet = presentation === "sheet";
  const close = () => {
    if (dismissable) onRequestClose?.();
  };

  return (
    <Modal
      {...props}
      visible={visible}
      transparent={!fullScreen}
      animationType={props.animationType ?? (fullScreen || sheet ? "slide" : "fade")}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      {fullScreen ? children : (
        <KeyboardAvoidingView
          behavior="height"
          style={{
            flex: 1,
            justifyContent: sheet ? "flex-end" : "center",
            alignItems: sheet ? "stretch" : "center",
            paddingTop: insets.top + 16,
            paddingBottom: sheet ? 0 : insets.bottom + 16,
            paddingHorizontal: sheet ? 0 : 20,
            backgroundColor: backdrop,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backdropLabel}
            onPress={close}
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <View
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: sheet ? undefined : 440,
              maxHeight: sheet ? "100%" : "85%",
              height: sheet ? sheetHeight : undefined,
              borderTopLeftRadius: sheet ? 22 : 18,
              borderTopRightRadius: sheet ? 22 : 18,
              borderBottomLeftRadius: sheet ? 0 : 18,
              borderBottomRightRadius: sheet ? 0 : 18,
              borderWidth: 1,
              borderColor: border,
              backgroundColor: surface,
              paddingBottom: sheet ? Math.max(insets.bottom, 16) : 0,
              overflow: "hidden",
            }}
          >
            {children}
          </View>
        </KeyboardAvoidingView>
      )}
    </Modal>
  );
}
