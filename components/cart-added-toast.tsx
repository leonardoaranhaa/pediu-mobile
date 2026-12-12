import { MaterialIcons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppPreferences } from "@/lib/app-preferences";
import { subscribeCartAdded } from "@/lib/cart-feedback";
import { bottomSafeInset, TAB_BAR_HEIGHT } from "@/lib/screen-space";

const VISIBLE_MS = 4500;

/** Short confirmation after adding to the bag, with a shortcut to it. */
export function CartAddedToast() {
  const { theme } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeCartAdded((next) => {
      setMessage(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(null), VISIBLE_MS);
    });
    return () => {
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // The bag itself already says what is in it.
  if (!message || pathname === "/cart" || pathname === "/checkout") return null;
  const overSearch = pathname === "/search";

  return (
    <View
      pointerEvents="box-none"
      style={[
        { position: "absolute", left: 0, right: 0, paddingHorizontal: 16, alignItems: "center", zIndex: 50 },
        // The Search keeps its title and field at the top, so the notice sits above
        // its tab bar instead of covering them (QA R3-43).
        overSearch
          ? { bottom: bottomSafeInset(insets.bottom, Platform.OS) + TAB_BAR_HEIGHT + 16 }
          : // Below the page header: the notice no longer covers the back arrow (R2-83).
            { top: insets.top + 64 },
      ]}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          // Centered, so on tablets and computers it lines up with the page column (QA R3-75).
          width: "100%",
          maxWidth: 520,
          flexDirection: "row",
          // With large text "Ver sacola" moves under the message instead of
          // squeezing it to one word per line (R2-75).
          flexWrap: "wrap",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: 10,
          paddingVertical: 10,
          paddingLeft: 14,
          paddingRight: 8,
          borderRadius: 16,
          // A dark bar in both modes: the light one glared on a dark screen (R2-59).
          backgroundColor: theme.deep,
          borderWidth: 1,
          borderColor: theme.line,
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 170, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <MaterialIcons name="check-circle" size={20} color={theme.onDeep} />
          <Text style={{ flex: 1, color: theme.onDeep, fontWeight: "800", fontSize: 14 }}>{message}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver sacola"
          onPress={() => {
            setMessage(null);
            router.push("/cart");
          }}
          style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12, borderRadius: 12, backgroundColor: theme.primary }}
        >
          <Text style={{ color: theme.onPrimary, fontWeight: "900", fontSize: 14 }}>Ver sacola</Text>
        </Pressable>
      </View>
    </View>
  );
}
