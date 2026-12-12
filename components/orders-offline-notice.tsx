import { MaterialIcons } from "@expo/vector-icons";
import { onlineManager } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppPreferences } from "@/lib/app-preferences";
import type { AppTheme } from "@/lib/app-preferences-core";
import { isNetworkError } from "@/lib/user-message";

/** The state of a polled order list: enough to tell "no internet" from "no orders". */
export type PolledQuery = {
  fetchStatus: "fetching" | "paused" | "idle";
  isError: boolean;
  error: unknown;
};

const subscribe = (listener: () => void) => onlineManager.subscribe(listener);
const isOnline = () => onlineManager.isOnline();

/**
 * True while the order list cannot reach the server. On the web the browser
 * says so at once (the query also pauses); on a phone the polling fetch fails
 * with a network error, the same signal checkout uses ("Sem conexão", R1-16).
 */
export function useOrdersOffline(query: PolledQuery): boolean {
  const online = useSyncExternalStore(subscribe, isOnline, () => true);
  return (
    !online ||
    query.fetchStatus === "paused" ||
    (query.isError && isNetworkError(query.error))
  );
}

const DEFAULT_OFFLINE_MESSAGE =
  "Pedidos novos podem não chegar. A lista atualiza sozinha quando a conexão voltar.";

/**
 * A banner while a polled screen cannot reach the server. By default it is the
 * merchant's (new orders may not arrive); `message` (or its alias `body`)
 * adapts it to other screens such as checkout tracking or Search.
 */
export function OrdersOfflineNotice({
  query,
  message,
  body,
}: {
  query: PolledQuery;
  message?: string;
  body?: string;
}) {
  const offline = useOrdersOffline(query);
  const { theme } = useAppPreferences();
  const styles = useMemo(() => noticeStyles(theme), [theme]);
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.box}>
      <MaterialIcons name="wifi-off" size={22} color={theme.danger} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>Sem conexão com a internet</Text>
        <Text style={styles.body}>{message ?? body ?? DEFAULT_OFFLINE_MESSAGE}</Text>
      </View>
    </View>
  );
}

function noticeStyles(theme: AppTheme) {
  return StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: theme.danger,
    backgroundColor: theme.card,
  },
  title: { color: theme.danger, fontSize: 15, fontWeight: "900" },
  body: { color: theme.ink, fontSize: 14, lineHeight: 19 },
  });
}
