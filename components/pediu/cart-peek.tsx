import { MaterialIcons } from "@expo/vector-icons";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bottomSafeInset, TAB_BAR_HEIGHT } from "@/lib/screen-space";
import { useLargeText } from "@/lib/large-text";
import {
  PediuPressable,
  PediuPulse,
  PediuReveal,
} from "@/components/pediu-motion";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

type Props = {
  itemCount: number;
  subtitle?: string;
  totalLabel: string;
  onPress: () => void;
};

export function CartPeek({ itemCount, subtitle, totalLabel, onPress }: Props) {
  const insets = useSafeAreaInsets();
  // Large text: the total moves under the store name and the arrow steps aside,
  // so the name gets the bar's width instead of "Loja Simulad…" (QA R3-67).
  const largeText = useLargeText();
  if (itemCount <= 0) return null;
  return (
    <PediuReveal
      variant="slideUp"
      style={[
        styles.wrap,
        { bottom: bottomSafeInset(insets.bottom, Platform.OS) + TAB_BAR_HEIGHT + 16 },
      ]}
    >
      <View pointerEvents="box-none">
        <PediuPressable style={styles.bar} onPress={onPress}>
          <View style={styles.left}>
            <PediuPulse>
              <View style={styles.count}>
                <Text style={styles.countText}>{itemCount}</Text>
              </View>
            </PediuPulse>
            <View style={styles.copy}>
              <Text style={styles.title}>Ver sacola</Text>
              {subtitle ? (
                <Text style={styles.sub} numberOfLines={largeText ? 3 : 2}>
                  {subtitle}
                </Text>
              ) : null}
              {largeText ? <Text style={styles.total}>{totalLabel}</Text> : null}
            </View>
          </View>
          {largeText ? null : (
            <View style={styles.right}>
              <Text style={styles.total}>{totalLabel}</Text>
              <MaterialIcons
                name="arrow-forward"
                size={18}
                color={THEMED_TOKENS.primaryFg}
              />
            </View>
          )}
        </PediuPressable>
      </View>
    </PediuReveal>
  );
}

const styles = themedStyleSheet(() => ({
  wrap: { position: "absolute", left: 16, right: 16, bottom: 88, zIndex: 20 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: THEMED_TOKENS.primary,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: THEMED_TOKENS.primary,
    shadowOpacity: THEMED_TOKENS.shadow.primary.shadowOpacity,
    shadowRadius: THEMED_TOKENS.shadow.primary.shadowRadius,
    shadowOffset: { width: 0, height: THEMED_TOKENS.shadow.primary.y },
    elevation: 6,
  },
  left: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  count: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,247,245,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  countText: { color: THEMED_TOKENS.primaryFg, fontSize: 14, fontWeight: "800" },
  copy: { flex: 1 },
  title: { color: THEMED_TOKENS.primaryFg, fontSize: 14, fontWeight: "800" },
  // Full-strength text and two lines: the faded 11px store name read at 2.7:1 and cut
  // to "Loja Simu…" with large text (QA R3-67).
  sub: {
    color: THEMED_TOKENS.primaryFg,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  right: { flexDirection: "row", alignItems: "center", gap: 6 },
  total: { color: THEMED_TOKENS.primaryFg, fontSize: 14, fontWeight: "800" },
}));
