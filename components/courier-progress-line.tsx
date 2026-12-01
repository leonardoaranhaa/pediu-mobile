import { MaterialIcons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { useAppPreferences } from "@/lib/app-preferences";

function clockOf(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Courier state on an order card ("Motoboy Ana a caminho da loja"). Announced
 * by screen readers when it changes, since the lists refresh on their own.
 */
export function CourierProgressLine({
  line,
  at,
  detail,
}: {
  line: string;
  /** Adds "às 14:32" to the line, e.g. the arrival time at the store. */
  at?: Date | string | null;
  detail?: string;
}) {
  const { theme } = useAppPreferences();
  const clock = clockOf(at);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 10,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: theme.primarySoft,
      }}
    >
      <MaterialIcons name="two-wheeler" size={22} color={theme.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            color: theme.ink,
            fontFamily: "Fredoka",
            fontSize: 17,
            fontWeight: "900",
          }}
        >
          {clock ? `${line} às ${clock}` : line}
        </Text>
        {detail ? (
          <Text style={{ color: theme.ink, fontFamily: "Nunito", fontSize: 14 }}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
