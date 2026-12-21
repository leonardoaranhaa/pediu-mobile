import "@/global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, router, usePathname } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { Platform, View } from "react-native";
import * as SystemUI from "expo-system-ui";
import "@/lib/_core/nativewind-pressable";
import { ThemeProvider } from "@/lib/theme-provider";
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import type { EdgeInsets, Metrics, Rect } from "react-native-safe-area-context";

import { trpc, createTRPCClient } from "@/lib/trpc";
import { initAppSentry } from "@/lib/_core/sentry";
import {
  initManusRuntime,
  subscribeSafeAreaInsets,
} from "@/lib/_core/manus-runtime";
import { AuthPromptHost } from "@/components/auth-prompt";
import { StoreOrderAlarm } from "@/components/store-order-alarm";
import { CartAddedToast } from "@/components/cart-added-toast";
import { BootSplash } from "@/components/boot-splash";
import { AuthProvider } from "@/providers/auth-provider";
import { CartProvider } from "@/providers/cart-provider";
import {
  AppPreferencesProvider,
  mascotReactionForPath,
  useAppPreferences,
} from "@/lib/app-preferences";
import {
  ONBOARDING_STORAGE_KEY,
  hasCompletedOnboarding,
  onboardingRememberedComplete,
  shouldRedirectToOnboarding,
} from "@/lib/onboarding-gate";

initAppSentry();

// Keep the native splash up until the first screen is ready; BootSplash takes over
// from it and hides it once its identical copy has painted.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ fade: false, duration: 0 });

const DEFAULT_WEB_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const DEFAULT_WEB_FRAME: Rect = { x: 0, y: 0, width: 0, height: 0 };

export const unstable_settings = {
  anchor: "(tabs)",
};

function SystemChrome() {
  const { theme, colorScheme } = useAppPreferences();
  useEffect(() => {
    if (Platform.OS === "web") return;
    void SystemUI.setBackgroundColorAsync(theme.canvas);
  }, [theme.canvas]);
  // Light status bar icons on the dark canvas, dark icons on the light one.
  return <StatusBar style={colorScheme === "dark" ? "light" : "dark"} translucent backgroundColor="transparent" />;
}

function MascotNavigationBridge() {
  const pathname = usePathname();
  const { setMascotMoment } = useAppPreferences();

  useEffect(() => {
    setMascotMoment(mascotReactionForPath(pathname));
  }, [pathname, setMascotMoment]);

  return null;
}

function OnboardingGate({ onSettled }: { onSettled: (returning: boolean) => void }) {
  const pathname = usePathname();
  const { theme } = useAppPreferences();
  const [hydrated, setHydrated] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ONBOARDING_STORAGE_KEY)
      .then((value) => {
        if (!active) return;
        setCompleted(
          hasCompletedOnboarding(value) || onboardingRememberedComplete(),
        );
        setHydrated(true);
      })
      .catch(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (onboardingRememberedComplete()) {
      if (!completed) setCompleted(true);
      return;
    }
    if (
      shouldRedirectToOnboarding({
        hydrated,
        completed,
        pathname,
      })
    ) {
      router.replace("/onboarding");
    }
  }, [completed, hydrated, pathname]);

  const cover =
    !hydrated ||
    shouldRedirectToOnboarding({
      hydrated,
      completed,
      pathname,
    });
  // The boot splash stays until we know which first screen to show.
  useEffect(() => {
    if (!cover) onSettled(completed);
  }, [completed, cover, onSettled]);
  if (!cover) return null;
  return (
    <View
      pointerEvents="auto"
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: theme.canvas,
        zIndex: 80,
      }}
    />
  );
}

function BootSplashHost({ ready, quick }: { ready: boolean; quick: boolean }) {
  const { theme } = useAppPreferences();
  return <BootSplash ready={ready} quick={quick} canvas={theme.canvas} />;
}

export default function RootLayout() {
  const initialInsets = initialWindowMetrics?.insets ?? DEFAULT_WEB_INSETS;
  const initialFrame = initialWindowMetrics?.frame ?? DEFAULT_WEB_FRAME;
  const [fontsLoaded, fontError] = useFonts({
    Fredoka: require("../assets/fonts/Fredoka.ttf"),
    Nunito: require("../assets/fonts/Nunito.ttf"),
  });

  const [insets, setInsets] = useState<EdgeInsets>(initialInsets);
  const [bootSettled, setBootSettled] = useState(false);
  const [bootQuick, setBootQuick] = useState(false);
  // People who already know the app get a shorter hand-off from the splash.
  const settleBoot = useCallback((returning: boolean) => {
    setBootQuick(returning);
    setBootSettled(true);
  }, []);
  const [frame, setFrame] = useState<Rect>(initialFrame);

  // Initialize Manus runtime for cookie injection from parent container
  useEffect(() => {
    initManusRuntime();
  }, []);

  const handleSafeAreaUpdate = useCallback((metrics: Metrics) => {
    setInsets(metrics.insets);
    setFrame(metrics.frame);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const unsubscribe = subscribeSafeAreaInsets(handleSafeAreaUpdate);
    return () => unsubscribe();
  }, [handleSafeAreaUpdate]);

  // Create clients once and reuse them
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Disable automatic refetching on window focus for mobile
            refetchOnWindowFocus: false,
            // Retry failed requests once
            retry: 1,
          },
        },
      }),
  );
  const [trpcClient] = useState(() => createTRPCClient());

  // Ensure minimum 8px padding for top and bottom on mobile
  const providerInitialMetrics = useMemo(() => {
    const metrics = initialWindowMetrics ?? {
      insets: initialInsets,
      frame: initialFrame,
    };
    return {
      ...metrics,
      insets: {
        ...metrics.insets,
        top: Math.max(metrics.insets.top, 16),
        bottom: Math.max(metrics.insets.bottom, 12),
      },
    };
  }, [initialInsets, initialFrame]);

  const content = (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#FFF4E8" }}>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
          {/* Default to hiding native headers so raw route segments don't appear (e.g. "(tabs)", "products/[id]"). */}
          {/* If a screen needs the native header, explicitly enable it and set a human title via Stack.Screen options. */}
          {/* in order for ios apps tab switching to work properly, use presentation: "fullScreenModal" for login page, whenever you decide to use presentation: "modal*/}
          <AppPreferencesProvider>
            <SystemChrome />
            <AuthPromptHost />
            <StoreOrderAlarm />
            <MascotNavigationBridge />
            <CartProvider>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="oauth/callback" />
              </Stack>
              <CartAddedToast />
            </CartProvider>
            <OnboardingGate onSettled={settleBoot} />
            <BootSplashHost ready={bootSettled} quick={bootQuick} />
          </AppPreferencesProvider>
          </AuthProvider>
        </QueryClientProvider>
      </trpc.Provider>
    </GestureHandlerRootView>
  );

  // The native splash stays up until this renders, so a font that fails to load
  // must not block forever: render with the system font instead.
  if (!fontsLoaded && !fontError) return null;

  const shouldOverrideSafeArea = Platform.OS === "web";

  if (shouldOverrideSafeArea) {
    return (
      <ThemeProvider>
        <SafeAreaProvider initialMetrics={providerInitialMetrics}>
          <SafeAreaFrameContext.Provider value={frame}>
            <SafeAreaInsetsContext.Provider value={insets}>
              {content}
            </SafeAreaInsetsContext.Provider>
          </SafeAreaFrameContext.Provider>
        </SafeAreaProvider>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <SafeAreaProvider initialMetrics={providerInitialMetrics}>
        {content}
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
