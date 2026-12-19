import { MaterialIcons } from "@expo/vector-icons";
import { Image, StyleSheet, Text, View } from "react-native";
import {
  PediuPressable,
  PediuPulse,
  PediuReveal,
} from "@/components/pediu-motion";
import { assetForCategory } from "@/lib/pediu-tokens";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

export type ProductCardItem = {
  id: number;
  name: string;
  store: string;
  price: string;
  distance: string;
  category: string;
  description?: string | null;
  imageUrl?: string | null;
  emoji?: string;
  available: boolean;
  flash?: boolean;
};

type Props = {
  product: ProductCardItem;
  onPress: () => void;
  featured?: boolean;
  delay?: number;
};

export function ProductCard({
  product,
  onPress,
  featured = false,
  delay = 0,
}: Props) {
  const fallbackPhoto = assetForCategory(product.category, product.id);
  return (
    <PediuReveal delay={delay}>
      <PediuPressable onPress={onPress} style={styles.pressable}>
        <View style={[styles.card, featured && styles.featured]}>
          <View style={[styles.imageWrap, featured && styles.imageFeatured]}>
            <Image
              source={
                product.imageUrl ? { uri: product.imageUrl } : fallbackPhoto
              }
              style={styles.image}
              resizeMode="cover"
            />
            <View style={styles.imageScrim} pointerEvents="none" />
            {product.flash ? (
              <PediuPulse style={styles.flashPulse}>
                <View style={styles.flashBadge}>
                  <MaterialIcons
                    name="bolt"
                    size={14}
                    color={THEMED_TOKENS.accentFg}
                  />
                  <Text style={styles.flashText}>Flash</Text>
                </View>
              </PediuPulse>
            ) : (
              <View style={styles.availablePill}>
                <View style={styles.dot} />
                <Text style={styles.availableText}>
                  {product.available ? "DISPONÍVEL" : "INDISPONÍVEL"}
                </Text>
              </View>
            )}
            <View style={styles.imageCopy}>
              <Text style={styles.name} numberOfLines={2}>
                {product.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {product.store} · {product.distance}
              </Text>
            </View>
          </View>
          <View style={styles.footer}>
            <Text style={styles.desc} numberOfLines={1}>
              {product.description || product.category}
            </Text>
            <Text style={styles.price}>{product.price}</Text>
          </View>
        </View>
      </PediuPressable>
    </PediuReveal>
  );
}

const styles = themedStyleSheet(() => ({
  pressable: { borderRadius: THEMED_TOKENS.radius.xxl, overflow: "hidden" },
  card: {
    backgroundColor: THEMED_TOKENS.surface,
    borderRadius: THEMED_TOKENS.radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: THEMED_TOKENS.line,
    shadowColor: THEMED_TOKENS.inkDeep,
    shadowOpacity: THEMED_TOKENS.shadow.card.shadowOpacity,
    shadowRadius: THEMED_TOKENS.shadow.card.shadowRadius,
    shadowOffset: { width: 0, height: THEMED_TOKENS.shadow.card.y },
    elevation: 3,
  },
  featured: { borderRadius: THEMED_TOKENS.radius.xxl },
  imageWrap: { height: 148, position: "relative" },
  imageFeatured: { height: 176 },
  image: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
  imageScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(17,17,17,0.13)",
    borderBottomWidth: 0,
  },
  flashPulse: { position: "absolute", top: 10, left: 10 },
  flashBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: THEMED_TOKENS.accent,
    borderRadius: THEMED_TOKENS.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  flashText: {
    color: THEMED_TOKENS.accentFg,
    fontSize: 11,
    fontWeight: "800",
  },
  availablePill: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "rgba(255,253,249,0.95)",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEMED_TOKENS.success,
  },
  availableText: {
    color: THEMED_TOKENS.success,
    fontSize: 9,
    fontWeight: "800",
  },
  imageCopy: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: "rgba(17,17,17,0.66)",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  name: {
    color: THEMED_TOKENS.white,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  meta: { color: "rgba(255,244,232,0.85)", fontSize: 11, marginTop: 2 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  desc: { flex: 1, color: THEMED_TOKENS.muted, fontSize: 12 },
  price: { color: THEMED_TOKENS.text, fontSize: 15, fontWeight: "900" },
}));
