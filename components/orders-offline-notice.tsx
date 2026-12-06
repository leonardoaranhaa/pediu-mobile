import { MaterialIcons } from "@expo/vector-icons";
import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import { PEDIU, themedStyleSheet } from "@/components/pediu-page";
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

/** A banner on the merchant's order screens while new orders may not arrive. */
export function OrdersOfflineNotice({ query }: { query: PolledQuery }) {
  const offline = useOrdersOffline(query);
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.box}>
      <MaterialIcons name="wifi-off" size={22} color={PEDIU.danger} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>Sem conexão com a internet</Text>
        <Text style={styles.body}>
          Pedidos novos podem não chegar. A lista atualiza sozinha quando a conexão voltar.
        </Text>
      </View>
    </View>
  );
}

const styles = themedStyleSheet(() => ({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: PEDIU.danger,
    backgroundColor: PEDIU.card,
  },
  title: { color: PEDIU.danger, fontSize: 15, fontWeight: "900" },
  body: { color: PEDIU.ink, fontSize: 14, lineHeight: 19 },
}));
