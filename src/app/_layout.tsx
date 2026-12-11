import "../../global.css";

import { useFonts } from "expo-font";
import { NavigationBar } from "expo-navigation-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  type Theme,
} from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { HeroUINativeProvider } from "heroui-native";
import { useEffect, type PropsWithChildren } from "react";
import { Dimensions, View, type ScaledSize } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LayoutDirection, useUniwind } from "uniwind";

import { initializeLocalDatabase } from "@/data/database/safe-startup";
import { OnboardingGate } from "@/features/onboarding/onboarding-gate";
import { StorageBoundary } from "@/features/onboarding/storage-recovery-screen";
import { LocalDataProvider } from "@/data/local-data-provider";
import { ProfileProvider } from "@/features/profile/profile-provider";
import { AppLockProvider } from "@/features/security/app-lock-provider";
import { NotificationNavigation } from "@/shared/navigation/notification-navigation";
import { WidgetNavigation } from "@/shared/navigation/widget-navigation";
import {
  LocalizationProvider,
  useAppLocalization,
} from "@/localization/localization-provider";
import {
  AppThemeController,
  useAppThemeColors,
} from "@/shared/theme/app-theme";
import { CLERK_PALETTE } from "@/shared/theme/clerk-palette";
import { APP_FONTS } from "@/shared/theme/fonts";
import {
  AppBottomSheetPortalHost,
  AppBottomSheetPortalLayer,
} from "@/shared/ui/app-bottom-sheet-portal";
import { AppAlertHost } from "@/shared/ui/app-alert";
import { LaunchAnimation } from "@/shared/ui/launch-animation";
import { LaunchAppGate } from "@/shared/ui/launch-gate";

const ROOT_BACKGROUNDS = {
  dark: CLERK_PALETTE.dark.background,
  light: CLERK_PALETTE.light.background,
} as const;

// Android's large-screen threshold; tablets and unfolded foldables may rotate.
const PHONE_MAX_SHORT_SIDE = 600;

// Hold the native splash until the launch animation has drawn its first
// frame (identical to the splash), so the hand-over is invisible. Must run at
// module scope, before the first render.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
// No cross-fade: the launch animation's first frame is identical to the
// native splash, so the hand-over must be instant. (Android otherwise fades
// the splash out over 400 ms on top of the animation.)
SplashScreen.setOptions({ duration: 0, fade: false });

function applyPhonePortraitLock(screen: ScaledSize) {
  const lock =
    Math.min(screen.width, screen.height) < PHONE_MAX_SHORT_SIDE
      ? ScreenOrientation.lockAsync(
          ScreenOrientation.OrientationLock.PORTRAIT_UP,
        )
      : ScreenOrientation.unlockAsync();
  void lock.catch(() => undefined);
}

// The manifest stays unrestricted for Play's large-screen policy; phones keep
// the portrait layout at runtime.
function usePhonePortraitLock() {
  useEffect(() => {
    applyPhonePortraitLock(Dimensions.get("screen"));
    const subscription = Dimensions.addEventListener(
      "change",
      ({ screen }: { screen: ScaledSize }) => applyPhonePortraitLock(screen),
    );
    return () => subscription.remove();
  }, []);
}

function LocalizedHeroUIProvider({ children }: PropsWithChildren) {
  const { isRTL } = useAppLocalization();

  return (
    <LayoutDirection rtl={isRTL}>
      <HeroUINativeProvider config={{ isRTL }}>{children}</HeroUINativeProvider>
    </LayoutDirection>
  );
}

function AppNavigation() {
  const { theme } = useUniwind();
  const { accent, background, border, danger, foreground } =
    useAppThemeColors();
  const isDark = theme === "dark";
  const baseNavigationTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme: Theme = {
    ...baseNavigationTheme,
    colors: {
      ...baseNavigationTheme.colors,
      primary: accent,
      background,
      card: background,
      text: foreground,
      border,
      notification: danger,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <View style={{ flex: 1, backgroundColor: background }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: background },
          }}
        />
      </View>
    </ThemeProvider>
  );
}

function AppSystemBars() {
  const { background, isDark } = useAppThemeColors();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(background);
  }, [background]);
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <NavigationBar style={isDark ? "light" : "dark"} />
    </>
  );
}

export default function RootLayout() {
  const { theme } = useUniwind();
  usePhonePortraitLock();
  // Register bundled fonts without blanking the entire SQLite/provider tree.
  const [fontsLoaded, fontsError] = useFonts(APP_FONTS);

  return (
    <GestureHandlerRootView
      style={{
        flex: 1,
        backgroundColor: ROOT_BACKGROUNDS[theme === "dark" ? "dark" : "light"],
      }}
    >
      <SafeAreaProvider>
        <StorageBoundary>
          <SQLiteProvider
            databaseName="budget-manager.db"
            onInit={initializeLocalDatabase}
          >
            <LocalDataProvider>
              <LocalizationProvider>
                <LocalizedHeroUIProvider>
                  <AppThemeController />
                  <AppSystemBars />
                  <AppLockProvider>
                    <AppBottomSheetPortalLayer>
                      <View style={{ flex: 1 }}>
                        {/* Screens mount under the minted coin, not during
                            the launch animation (see launch-gate.tsx). */}
                        <LaunchAppGate ready={fontsLoaded || !!fontsError}>
                          <OnboardingGate>
                            <ProfileProvider>
                              <AppNavigation />
                              <NotificationNavigation />
                              <WidgetNavigation />
                            </ProfileProvider>
                          </OnboardingGate>
                        </LaunchAppGate>
                        <AppBottomSheetPortalHost />
                      </View>
                    </AppBottomSheetPortalLayer>
                  </AppLockProvider>
                </LocalizedHeroUIProvider>
              </LocalizationProvider>
            </LocalDataProvider>
          </SQLiteProvider>
        </StorageBoundary>
        <AppAlertHost />
      </SafeAreaProvider>
      <LaunchAnimation />
    </GestureHandlerRootView>
  );
}
