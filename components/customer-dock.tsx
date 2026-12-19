import { MaterialIcons } from "@expo/vector-icons";
import type { Ref } from "react";
import { Platform, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PediuPressable } from "@/components/pediu-motion";
import { useAppPreferences } from "@/lib/app-preferences";
import { cardElevation } from "@/lib/pediu-tokens";
import { DOCK_LABEL_MAX_SCALE, bottomSafeInset, dockLayout } from "@/lib/screen-space";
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
  const { width, fontScale } = useWindowDimensions();
  const bottom = bottomSafeInset(insets.bottom, Platform.OS);
  // Large text / display zoom: tabs share the width evenly; labels shrink, and
  // fall back to icons only (still named for screen readers) before overflowing.
  const { edge, labelSize } = dockLayout({
    width,
    fontScale,
    labels: items.map((item) => item.label),
    sideSpace: 52,
    itemPadding: 0,
    baseSize: 11,
    charWidth: 0.55,
  });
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
        edge ? styles.barEdge : null,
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
            {labelSize ? (
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={DOCK_LABEL_MAX_SCALE}
                style={[styles.label, { color, fontSize: labelSize, fontWeight: item.selected ? "900" : "700" }]}
              >
                {item.label}
              </Text>
            ) : null}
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
  // Edge to edge when the side margins would make a tab narrower than 48dp.
  barEdge: { left: 0, right: 0, borderRadius: 0, borderLeftWidth: 0, borderRightWidth: 0, paddingHorizontal: 0 },
  // Equal shares whatever the label: a bold or longer label used to widen its own tab and
  // leave Início/Perfil at 46dp with large text (QA R3-69).
  item: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, alignItems: "center", justifyContent: "center", gap: 3, height: 56, borderRadius: 20 },
  pill: { width: "100%", maxWidth: 52, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  label: { fontFamily: THEMED_TOKENS.fontBody, fontSize: 11, maxWidth: "100%" },
}));
