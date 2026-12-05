import { MaterialIcons } from "@expo/vector-icons";
import type { Ref } from "react";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PediuPressable } from "@/components/pediu-motion";
import { useAppPreferences } from "@/lib/app-preferences";
import { cardElevation } from "@/lib/pediu-tokens";
import { bottomSafeInset } from "@/lib/screen-space";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

export type CustomerDockItem = {
  id: string;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  a11y: string;
  selected: boolean;
  onPress: () => void;
  ref?: Ref<View>;
};

/** The customer's bottom tab bar: same look on the home and on screens like Search. */
export function CustomerDock({ items }: { items: CustomerDockItem[] }) {
  const { theme } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const bottom = bottomSafeInset(insets.bottom, Platform.OS);
  return (
    <>
      {/* Page content scrolls under the floating bar; this band of canvas keeps
          it from showing between the bar and the bottom edge. */}
      <View
        pointerEvents="none"
        style={[styles.backdrop, { height: bottom + BAR_HEIGHT / 2, backgroundColor: theme.canvas }]}
      />
    <View
      style={[
        styles.bar,
        { bottom, backgroundColor: theme.card, borderColor: theme.line },
        cardElevation("raised"),
      ]}
    >
      {items.map((item) => {
        const color = item.selected ? theme.primary : theme.muted;
        return (
          <PediuPressable
            key={item.id}
            ref={item.ref}
            accessibilityRole="button"
            accessibilityLabel={item.a11y}
            accessibilityState={{ selected: item.selected }}
            style={styles.item}
            onPress={item.onPress}
          >
            <View style={[styles.pill, item.selected && { backgroundColor: theme.primarySoft }]}>
              <MaterialIcons name={item.icon} size={22} color={color} />
            </View>
            <Text style={[styles.label, { color, fontWeight: item.selected ? "900" : "700" }]}>{item.label}</Text>
          </PediuPressable>
        );
      })}
    </View>
    </>
  );
}

const BAR_HEIGHT = 78;

const styles = themedStyleSheet(() => ({
  backdrop: { position: "absolute", left: 0, right: 0, bottom: 0 },
  bar: {
    position: "absolute",
    left: 16,
    right: 16,
    height: BAR_HEIGHT,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 10,
  },
  item: { alignItems: "center", justifyContent: "center", gap: 3, minWidth: 64, height: 56, borderRadius: 20 },
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  label: { fontFamily: THEMED_TOKENS.fontBody, fontSize: 11 },
}));
