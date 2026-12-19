import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text, View } from "react-native";
import {
  PediuFloating,
  PediuPressable,
  PediuReveal,
} from "@/components/pediu-motion";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

const TILES = [
  {
    key: "taste",
    title: "O que pedir?",
    subtitle: "Sabor do momento",
    href: "/taste" as const,
    icon: "auto-awesome" as const,
    bg: THEMED_TOKENS.primary,
    fg: THEMED_TOKENS.primaryFg,
    accent: THEMED_TOKENS.primaryFg,
  },
  {
    key: "market",
    title: "Mercado Flash",
    subtitle: "Mercado perto de você",
    href: "/market" as const,
    icon: "storefront" as const,
    bg: THEMED_TOKENS.inkDeep,
    fg: THEMED_TOKENS.white,
    accent: THEMED_TOKENS.accent,
  },
];

export function DiscoveryTiles() {
  return (
    <View style={styles.grid}>
      {TILES.map((tile, index) => (
        <PediuReveal key={tile.key} delay={index * 70} style={styles.tileSlot}>
          <PediuPressable
            style={[styles.tile, { backgroundColor: tile.bg }]}
            onPress={() => router.push(tile.href)}
          >
            <MaterialIcons name={tile.icon} size={22} color={tile.accent} />
            <Text style={[styles.title, { color: tile.fg }]}>{tile.title}</Text>
            <Text style={[styles.sub, { color: tile.fg, opacity: 0.75 }]}>
              {tile.subtitle}
            </Text>
          </PediuPressable>
        </PediuReveal>
      ))}
    </View>
  );
}

export function FlashRadarBanner({ count }: { count: number }) {
  return (
    <PediuReveal delay={150}>
      <PediuPressable
        style={styles.radar}
        onPress={() => router.push("/flash")}
      >
        <PediuFloating distance={3} duration={2100} style={styles.radarIcon}>
          <MaterialIcons name="bolt" size={20} color={THEMED_TOKENS.accentFg} />
        </PediuFloating>
        <View style={styles.radarCopy}>
          <Text style={styles.radarTitle}>Flash perto de você</Text>
          <Text style={styles.radarSub}>
            {count > 0
              ? `${count} opções com entrega rápida`
              : "Veja lojas elegíveis a entrega Flash"}
          </Text>
        </View>
        <MaterialIcons
          name="chevron-right"
          size={22}
          color={THEMED_TOKENS.inkDeep}
        />
      </PediuPressable>
    </PediuReveal>
  );
}

const styles = themedStyleSheet(() => ({
  grid: { flexDirection: "row", gap: 10 },
  tileSlot: { flex: 1 },
  tile: {
    borderRadius: 24,
    padding: 16,
    minHeight: 118,
    justifyContent: "space-between",
    shadowColor: THEMED_TOKENS.inkDeep,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  title: {
    marginTop: 18,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  sub: { fontSize: 11, marginTop: 4, fontWeight: "600" },
  radar: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: THEMED_TOKENS.surface,
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: THEMED_TOKENS.line,
    shadowColor: THEMED_TOKENS.inkDeep,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  radarIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: THEMED_TOKENS.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  radarCopy: { flex: 1 },
  radarTitle: { color: THEMED_TOKENS.text, fontSize: 14, fontWeight: "800" },
  radarSub: { color: THEMED_TOKENS.muted, fontSize: 11, marginTop: 2 },
}));
