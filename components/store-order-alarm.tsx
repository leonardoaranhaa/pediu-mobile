import { useEffect, useRef } from "react";
import { Platform, Vibration } from "react-native";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";

function canPlaySound() {
  if (Platform.OS !== "web" || typeof navigator === "undefined") return true;
  const activation = (navigator as { userActivation?: { hasBeenActive?: boolean } }).userActivation;
  // Browsers without this API: try anyway, as before.
  return activation?.hasBeenActive !== false;
}

export function StoreOrderAlarm() {
  const { user } = useAuth();
  const isMerchant = user?.role === "merchant" || Boolean(user?.roles?.includes("merchant"));
  const orders = trpc.pediu.orders.storeMine.useQuery(undefined, {
    enabled: isMerchant,
    refetchInterval: 8_000,
  });
  const pending = (orders.data ?? []).some((order) => order.status === "Pendente");
  const player = useAudioPlayer(require("../assets/sounds/new-order.wav"));
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    if (!pending) {
      player.pause();
      return;
    }
    const ring = () => {
      try {
        // On the web the browser blocks sound until the first tap on the page, and
        // expo-audio leaves that refusal unhandled ("play() failed"): only vibrate then.
        if (canPlaySound()) {
          player.seekTo(0);
          player.play();
        }
      } catch {
        // The alert still vibrates when the sound cannot start.
      }
      if (Platform.OS === "web") Vibration.vibrate?.(400);
      else {
        Vibration.vibrate(400);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
    };
    ring();
    timer.current = setInterval(ring, 4_000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [pending, player]);

  return null;
}
