import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { edgeModalProps } from "@/components/edge-modal";

import {
  PediuFloating,
  PediuPressable,
  PediuPulse,
  PediuReveal,
} from "@/components/pediu-motion";
import type { AppTheme } from "@/lib/app-preferences";
import type { HomeContext } from "@/lib/home-context";
import { FOOD_ASSETS } from "@/lib/pediu-tokens";
import { uniqueStoreStories } from "@/lib/story-rail";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

type DiscoveryProduct = {
  id: number;
  name: string;
  store: string;
  price: string;
  distance: string;
  category: string;
  available: boolean;
  description?: string | null;
  imageUrl?: string | null;
  adHeadline?: string | null;
  adDescription?: string | null;
  adOfferLabel?: string | null;
  emoji: string;
  flash?: boolean;
};

type DiscoveryNotification = {
  id: number;
  title: string;
  body: string;
  readAt: Date | string | null;
  actionPath?: string | null;
};

const STORY_GRADIENTS = ["#E20D2A", "#FFC400", "#111111", "#0B8A5C"];
const DISCOVERY_CATEGORIES = [
  { label: "Flash", query: "__flash__", image: FOOD_ASSETS.burger },
  { label: "Pizza", query: "Pizza", image: FOOD_ASSETS.pizza },
  { label: "Burger", query: "Lanches", image: FOOD_ASSETS.burger },
  { label: "Japonesa", query: "Japonesa", image: FOOD_ASSETS.sushi },
  { label: "Brasileira", query: "Brasileira", image: FOOD_ASSETS.feijoada },
  { label: "Saudável", query: "Saudável", image: FOOD_ASSETS.acai },
];

export function PediuV2Discovery({
  theme,
  homeContext,
  motionEnabled,
  products,
  notifications,
  onProductPress,
  onReadNotification,
  onSearch,
  onAssistant,
  onOrders,
  onBenefits,
  onMarket,
  onCategory,
  activeOrder,
  onActiveOrder,
}: {
  theme: AppTheme;
  homeContext: HomeContext;
  motionEnabled: boolean;
  products: DiscoveryProduct[];
  notifications: DiscoveryNotification[];
  onProductPress: (product: DiscoveryProduct) => void;
  onReadNotification: (notificationId: number) => void;
  onSearch: () => void;
  onAssistant: () => void;
  onOrders: () => void;
  onBenefits: () => void;
  onMarket: () => void;
  onCategory: (value: string) => void;
  activeOrder?: { id: number; status: string };
  onActiveOrder: () => void;
}) {
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [promoIndex, setPromoIndex] = useState(0);
  const stories = useMemo(() => uniqueStoreStories(products, 8), [products]);
  const flashProducts = useMemo(
    () =>
      products
        .filter((product) => product.flash || Boolean(product.adOfferLabel))
        .slice(0, 4),
    [products],
  );

  return (
    <View style={styles.root}>
      <LiveTicker
        theme={theme}
        context={homeContext}
        locationLabel={"perto de você"}
        flashCount={flashProducts.length}
        onPress={onSearch}
      />
      <ContextFocus
        theme={theme}
        context={homeContext}
        onMarket={onMarket}
        onSearch={onSearch}
      />
      {activeOrder ? (
        <LiveBanner order={activeOrder} theme={theme} onPress={onActiveOrder} />
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.storyRail}
      >
        {stories.length
          ? stories.map((product, index) => (
              <PediuPressable
                key={product.id}
                accessibilityRole="button"
                accessibilityLabel={`Ver ${product.store}`}
                onPress={() => setStoryIndex(index)}
                style={styles.storyItem}
              >
                  <View
                    style={[
                      styles.storyRing,
                      {
                        backgroundColor:
                          STORY_GRADIENTS[index % STORY_GRADIENTS.length],
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.storyImage,
                        { backgroundColor: theme.canvas },
                      ]}
                    >
                      {product.imageUrl ? (
                        <Image
                          source={{ uri: product.imageUrl }}
                          style={styles.storyImageAsset}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text style={styles.storyEmoji}>{product.emoji}</Text>
                      )}
                    </View>
                  </View>
                  <Text
                    numberOfLines={2}
                    style={[styles.storyLabel, { color: theme.text }]}
                  >
                    {product.store}
                  </Text>
                </PediuPressable>
            ))
          : DISCOVERY_CATEGORIES.map((category, index) => (
              <PediuReveal
                key={category.label}
                delay={index * 55}
                enabled={motionEnabled}
              >
                <PediuPressable
                  onPress={() => onCategory(category.query)}
                  style={styles.storyItem}
                >
                  <View
                    style={[
                      styles.storyRing,
                      {
                        backgroundColor:
                          STORY_GRADIENTS[index % STORY_GRADIENTS.length],
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.storyImage,
                        { backgroundColor: theme.canvas },
                      ]}
                    >
                      <Image
                        source={category.image}
                        style={styles.storyImageAsset}
                        resizeMode="cover"
                      />
                    </View>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.storyLabel, { color: theme.text }]}
                  >
                    {category.label}
                  </Text>
                </PediuPressable>
              </PediuReveal>
            ))}
      </ScrollView>

      {flashProducts.length ? (
        <PromoReel
          theme={theme}
          products={flashProducts}
          index={promoIndex}
          onIndexChange={setPromoIndex}
          onAssistant={onAssistant}
          onBenefits={onBenefits}
          onOrders={onOrders}
          onMarket={onMarket}
          onSearch={onSearch}
        />
      ) : null}

      <DealsStrip
        theme={theme}
        motionEnabled={motionEnabled}
        products={flashProducts}
        onProductPress={onProductPress}
      />

      {products.length ? (
        <FeatureTiles
          theme={theme}
          onTaste={onAssistant}
          onMarket={onMarket}
          showMarket={flashProducts.length > 0}
        />
      ) : null}

      {flashProducts.length ? (
        <FlashRadar
          theme={theme}
          count={flashProducts.length}
          onPress={() => onProductPress(flashProducts[0])}
        />
      ) : null}

      <PediuPressable
        onPress={onSearch}
        style={[
          styles.searchAction,
          { backgroundColor: theme.deep, borderColor: theme.deep },
        ]}
      >
        <MaterialIcons name="search" size={19} color={theme.highlight} />
        <Text style={[styles.searchActionText, { color: theme.highlight }]}>
          Ver todos os sabores e serviços
        </Text>
        <MaterialIcons name="arrow-forward" size={18} color={theme.highlight} />
      </PediuPressable>

      {storyIndex !== null && stories[storyIndex] ? (
        <StoryViewer
          stories={stories}
          index={storyIndex}
          onClose={() => setStoryIndex(null)}
          onNext={() =>
            setStoryIndex((current) =>
              current === null || current + 1 >= stories.length
                ? null
                : current + 1,
            )
          }
          onPrevious={() =>
            setStoryIndex((current) =>
              current === null ? null : Math.max(0, current - 1),
            )
          }
          onProductPress={onProductPress}
        />
      ) : null}
    </View>
  );
}

function LiveTicker({
  theme,
  context,
  locationLabel,
  flashCount,
  onPress,
}: {
  theme: AppTheme;
  context: HomeContext;
  locationLabel: string;
  flashCount: number;
  onPress: () => void;
}) {
  return (
    <PediuPressable
      accessibilityLabel="Abrir ofertas Flash"
      onPress={onPress}
      style={[styles.liveTicker, { backgroundColor: theme.highlight }]}
    >
      <Text style={[styles.liveTickerText, { color: theme.highlightText }]}>
        {flashCount
          ? `${context.focusLabel} · ${flashCount} oferta(s) · ${locationLabel}`
          : `${context.focusLabel} · ${locationLabel}`}
      </Text>
      <MaterialIcons
        name="arrow-forward"
        size={16}
        color={theme.highlightText}
      />
    </PediuPressable>
  );
}

function ContextFocus({
  theme,
  context,
  onMarket,
  onSearch,
}: {
  theme: AppTheme;
  context: HomeContext;
  onMarket: () => void;
  onSearch: () => void;
}) {
  const marketWindow = ["morning", "lunch", "afternoon"].includes(
    context.period,
  );
  return (
    <PediuPressable
      onPress={marketWindow ? onMarket : onSearch}
      style={[
        styles.contextFocus,
        { backgroundColor: theme.card, borderColor: theme.line },
      ]}
    >
      <View
        style={[
          styles.contextFocusIcon,
          { backgroundColor: theme.primarySoft },
        ]}
      >
        <MaterialIcons name="schedule" size={18} color={theme.primary} />
      </View>
      <View style={styles.contextFocusCopy}>
        <Text style={[styles.contextFocusTitle, { color: theme.ink }]}>
          Agora: {context.focusLabel}
        </Text>
        <Text
          style={[styles.contextFocusSubtitle, { color: theme.muted }]}
          numberOfLines={2}
        >
          {context.focusDescription}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={20} color={theme.muted} />
    </PediuPressable>
  );
}

function LiveBanner({
  order,
  theme,
  onPress,
}: {
  order: { id: number; status: string };
  theme: AppTheme;
  onPress: () => void;
}) {
  return (
    <PediuPressable
      onPress={onPress}
      style={[styles.liveBanner, { backgroundColor: theme.deep }]}
    >
      <View style={styles.liveBannerDotWrap}>
        <PediuPulse style={styles.liveBannerPulse}>
          <View
            style={[styles.liveBannerDot, { backgroundColor: theme.primary }]}
          />
        </PediuPulse>
      </View>
      <View style={styles.liveBannerCopy}>
        <Text style={styles.liveBannerTitle}>
          {order.status} · pedido #{order.id}
        </Text>
        <Text style={styles.liveBannerSubtitle}>
          Acompanhe o status atualizado
        </Text>
      </View>
      <MaterialIcons
        name="chevron-right"
        size={20}
        color="rgba(255,244,232,0.52)"
      />
    </PediuPressable>
  );
}

function PromoReel({
  theme,
  products,
  index,
  onIndexChange,
  onAssistant,
  onBenefits,
  onOrders,
  onMarket,
  onSearch,
}: {
  theme: AppTheme;
  products: DiscoveryProduct[];
  index: number;
  onIndexChange: (index: number) => void;
  onAssistant: () => void;
  onBenefits: () => void;
  onOrders: () => void;
  onMarket: () => void;
  onSearch: () => void;
}) {
  const railRef = useRef<ScrollView>(null);
  const firstProduct = products[0];
  const cards = [
    {
      tone: "primary" as const,
      icon: "bolt" as const,
      image: FOOD_ASSETS.pizza,
      title: firstProduct?.name || "Chega mais rápido",
      subtitle:
        firstProduct?.adOfferLabel || "Lojas com entrega mais rápida.",
      action: onSearch,
    },
    {
      tone: "ink" as const,
      icon: "auto-awesome" as const,
      image: FOOD_ASSETS.acai,
      title: "Sabor do momento",
      subtitle: "Fale ou digite e encontre uma boa ideia.",
      action: onAssistant,
    },
    {
      tone: "primary" as const,
      icon: "local-offer" as const,
      image: FOOD_ASSETS.burger,
      title: "Pediu Vantagens",
      subtitle: "Cupons reais e condições dos lojistas.",
      action: onBenefits,
    },
    {
      tone: "ink" as const,
      icon: "store" as const,
      image: FOOD_ASSETS.feijoada,
      title: "Mercado Pediu",
      subtitle: "Hortifruti e mercearia por unidade.",
      action: onMarket,
    },
    {
      tone: "accent" as const,
      icon: "receipt-long" as const,
      image: FOOD_ASSETS.sushi,
      title: "Acompanhe de perto",
      subtitle: "Veja seus pedidos e o status atualizado.",
      action: onOrders,
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      const next = (index + 1) % cards.length;
      railRef.current?.scrollTo({ x: next * 360, animated: true });
      onIndexChange(next);
    }, 4200);
    return () => clearInterval(timer);
  }, [cards.length, index, onIndexChange]);

  return (
    <View style={styles.promoWrap}>
      <ScrollView
        ref={railRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.promoRail}
        snapToInterval={360}
        decelerationRate="fast"
      >
        {cards.map((card, cardIndex) => (
          <View key={`${card.title}-${cardIndex}`} style={styles.promoSlot}>
            <PromoCard
              theme={theme}
              tone={card.tone}
              icon={card.icon}
              title={card.title}
              subtitle={card.subtitle}
              action={card.action}
              image={card.image}
            />
          </View>
        ))}
      </ScrollView>
      <View style={styles.promoDots}>
        {cards.map((card, cardIndex) => (
          <View
            key={`${card.title}-dot`}
            style={[
              styles.promoDot,
              cardIndex === index && styles.promoDotActive,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

function DealsStrip({
  theme,
  motionEnabled,
  products,
  onProductPress,
}: {
  theme: AppTheme;
  motionEnabled: boolean;
  products: DiscoveryProduct[];
  onProductPress: (product: DiscoveryProduct) => void;
}) {
  if (!products.length) return null;
  return (
    <View style={styles.dealsSection}>
      <View style={styles.dealsHeader}>
        <View>
          <View style={styles.dealsKickerRow}>
            <MaterialIcons name="bolt" size={15} color={theme.primary} />
            <Text style={[styles.dealsKicker, { color: theme.primary }]}>
              RELÂMPAGO
            </Text>
          </View>
          <Text style={[styles.dealsTitle, { color: theme.ink }]}>
            Ofertas que correm
          </Text>
        </View>
        <View style={[styles.dealsStatus, { backgroundColor: theme.deep }]}>
          <MaterialIcons name="timer" size={14} color={theme.highlight} />
          <Text style={styles.dealsStatusText}>AGORA</Text>
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dealsRail}
      >
        {products.map((product, index) => (
          <PediuReveal
            key={product.id}
            delay={index * 50}
            enabled={motionEnabled}
          >
            <PediuPressable
              onPress={() => onProductPress(product)}
              style={[styles.dealCard, { backgroundColor: theme.card }]}
            >
              <View style={styles.dealImageWrap}>
                {product.imageUrl ? (
                  <Image
                    source={{ uri: product.imageUrl }}
                    style={styles.dealImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.dealEmoji}>{product.emoji}</Text>
                )}
                <View
                  style={[styles.dealBadge, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.dealBadgeText}>FLASH</Text>
                </View>
              </View>
              <View style={styles.dealCopy}>
                <Text
                  style={[styles.dealName, { color: theme.ink }]}
                  numberOfLines={1}
                >
                  {product.name}
                </Text>
                <Text
                  style={[styles.dealSubtitle, { color: theme.muted }]}
                  numberOfLines={1}
                >
                  {product.adOfferLabel || product.category}
                </Text>
                <Text style={[styles.dealFooter, { color: theme.primary }]}>
                  {product.price} · entrega Flash
                </Text>
              </View>
            </PediuPressable>
          </PediuReveal>
        ))}
      </ScrollView>
    </View>
  );
}

function StoryViewer({
  stories,
  index,
  onClose,
  onNext,
  onPrevious,
  onProductPress,
}: {
  stories: DiscoveryProduct[];
  index: number;
  onClose: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onProductPress: (product: DiscoveryProduct) => void;
}) {
  const product = stories[index];
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const timer = setTimeout(onNext, 4200);
    return () => clearTimeout(timer);
  }, [index, onNext]);

  if (!product) return null;

  return (
    <Modal
      visible
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      {...edgeModalProps}
    >
      <View style={[styles.storyViewer, { paddingTop: insets.top }]}>
        <StatusBar style="light" translucent backgroundColor="transparent" />
        <View style={[styles.storyProgressRow, { top: insets.top + 8 }]}>
          {stories.map((story, storyNumber) => (
            <View key={story.id} style={styles.storyProgressTrack}>
              {storyNumber < index ? (
                <View style={styles.storyProgressFill} />
              ) : storyNumber === index ? (
                <View
                  style={[styles.storyProgressFill, styles.storyProgressActive]}
                />
              ) : null}
            </View>
          ))}
        </View>
        <View style={[styles.storyViewerHeader, { top: insets.top + 22 }]}>
          <Text style={styles.storyViewerTitle}>{product.store}</Text>
          <PediuPressable
            onPress={onClose}
            accessibilityLabel="Fechar story"
            style={styles.storyClose}
          >
            <MaterialIcons name="close" size={22} color="#FFFDF9" />
          </PediuPressable>
        </View>
        <View style={styles.storyViewerMedia}>
          {product.imageUrl ? (
            <Image
              source={{ uri: product.imageUrl }}
              style={styles.storyViewerImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.storyViewerFallback}>
              <Text style={styles.storyViewerEmoji}>{product.emoji}</Text>
            </View>
          )}
          <View style={styles.storyViewerScrim} pointerEvents="none" />
          <View style={styles.storyViewerCopy} pointerEvents="box-none">
            <Text style={styles.storyViewerKicker}>PEDIU AGORA</Text>
            <Text style={styles.storyViewerHeadline}>
              {product.adHeadline || product.name}
            </Text>
            <Text style={styles.storyViewerDescription}>
              {product.adDescription ||
                product.description ||
                "Uma boa escolha do catálogo do Pediu, perto de você."}
            </Text>
            <PediuPressable
              style={styles.storyViewerCta}
              onPress={() => {
                onClose();
                onProductPress(product);
              }}
            >
              <Text style={styles.storyViewerCtaText}>Pedir agora</Text>
              <MaterialIcons name="arrow-forward" size={18} color="#FFFDF9" />
            </PediuPressable>
          </View>
          <PediuPressable
            style={styles.storyTapPrevious}
            onPress={onPrevious}
            accessibilityLabel="Story anterior"
          >
            <View />
          </PediuPressable>
          <PediuPressable
            style={styles.storyTapNext}
            onPress={onNext}
            accessibilityLabel="Próximo story"
          >
            <View />
          </PediuPressable>
        </View>
      </View>
    </Modal>
  );
}

function PromoCard({
  theme,
  tone,
  icon,
  image,
  title,
  subtitle,
  action,
}: {
  theme: AppTheme;
  tone: "primary" | "ink" | "accent";
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  image: number;
  title: string;
  subtitle: string;
  action: () => void;
}) {
  const backgroundColor =
    tone === "primary"
      ? theme.primary
      : tone === "ink"
        ? theme.ink
        : theme.highlight;
  const foreground = tone === "accent" ? theme.highlightText : "#FFF7F5";
  return (
    <PediuPressable
      onPress={action}
      style={[
        styles.promoCard,
        { backgroundColor, shadowColor: backgroundColor },
      ]}
    >
      <Image source={image} style={styles.promoImage} resizeMode="cover" />
      <View style={styles.promoImageScrim} pointerEvents="none" />
      <View
        style={[
          styles.promoIcon,
          {
            backgroundColor:
              tone === "accent"
                ? "rgba(17,17,17,0.12)"
                : "rgba(255,255,255,0.16)",
          },
        ]}
      >
        <MaterialIcons name={icon} size={18} color={foreground} />
      </View>
      <Text style={[styles.promoKicker, { color: foreground, opacity: 0.76 }]}>
        PEDIU AGORA
      </Text>
      <Text
        numberOfLines={2}
        style={[styles.promoTitle, { color: foreground }]}
      >
        {title}
      </Text>
      <Text
        numberOfLines={2}
        style={[styles.promoSubtitle, { color: foreground, opacity: 0.76 }]}
      >
        {subtitle}
      </Text>
    </PediuPressable>
  );
}

function FeatureTiles({
  theme,
  onTaste,
  onMarket,
  showMarket,
}: {
  theme: AppTheme;
  onTaste: () => void;
  onMarket: () => void;
  showMarket: boolean;
}) {
  return (
    <View style={styles.featureTiles}>
      <PediuPressable
        onPress={onTaste}
        style={[styles.featureTile, { backgroundColor: theme.primary }]}
      >
        <MaterialIcons name="auto-awesome" size={22} color="#FFFDF9" />
        <Text style={styles.featureTileTitle}>O que pedir?</Text>
        <Text style={styles.featureTileSubtitle}>Sabor do momento</Text>
      </PediuPressable>
      {showMarket ? (
        <PediuPressable
          onPress={onMarket}
          style={[styles.featureTile, { backgroundColor: theme.deep }]}
        >
          <MaterialIcons name="storefront" size={22} color={theme.highlight} />
          <Text style={styles.featureTileTitle}>Mercado Flash</Text>
          <Text style={styles.featureTileSubtitle}>Mercado perto de você</Text>
        </PediuPressable>
      ) : null}
    </View>
  );
}

function FlashRadar({
  theme,
  count,
  onPress,
}: {
  theme: AppTheme;
  count: number;
  onPress: () => void;
}) {
  return (
    <PediuPressable
      onPress={onPress}
      style={[styles.radar, { backgroundColor: theme.deep }]}
    >
      <View style={styles.radarGrid} pointerEvents="none">
        <View style={styles.radarGridHorizontal} />
        <View style={styles.radarGridVertical} />
        <PediuPulse style={styles.radarRing}>
          <View
            style={[styles.radarRingInner, { borderColor: theme.highlight }]}
          />
        </PediuPulse>
        <PediuFloating
          distance={3}
          duration={1600}
          style={styles.radarCoreWrap}
        >
          <View
            style={[styles.radarCore, { backgroundColor: theme.highlight }]}
          />
        </PediuFloating>
        <View
          style={[
            styles.radarPin,
            styles.radarPinOne,
            { backgroundColor: theme.primary },
          ]}
        />
        <View
          style={[
            styles.radarPin,
            styles.radarPinTwo,
            { backgroundColor: theme.highlight },
          ]}
        />
      </View>
      <View style={styles.radarCopy}>
        <View style={styles.radarKickerRow}>
          <MaterialIcons name="bolt" size={15} color={theme.highlight} />
          <Text style={[styles.radarKicker, { color: theme.highlight }]}>
            RADAR FLASH
          </Text>
        </View>
        <Text style={styles.radarTitle}>
          {count ? `${count} oferta(s) ativa(s) agora` : "Ofertas em movimento"}
        </Text>
        <Text style={styles.radarSubtitle}>
          Toque para descobrir o que pode chegar mais rápido.
        </Text>
      </View>
      <MaterialIcons name="arrow-forward" size={20} color={theme.highlight} />
    </PediuPressable>
  );
}

const styles = themedStyleSheet(() => ({
  root: { gap: 14, marginTop: 18 },
  liveTicker: {
    minHeight: 34,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(26,18,12,0.08)",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  liveTickerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "800",
    fontFamily: "Nunito",
  },
  contextFocus: {
    minHeight: 64,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  contextFocusIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  contextFocusCopy: { flex: 1, minWidth: 0, gap: 2 },
  contextFocusTitle: {
    fontSize: 13,
    fontWeight: "900",
    fontFamily: "Fredoka",
  },
  contextFocusSubtitle: { fontSize: 10, lineHeight: 14, fontFamily: "Nunito" },
  liveBanner: {
    minHeight: 66,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  liveBannerDotWrap: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  liveBannerPulse: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  liveBannerDot: { width: 10, height: 10, borderRadius: 5 },
  liveBannerCopy: { flex: 1, gap: 3 },
  liveBannerTitle: {
    color: "#FFF4E8",
    fontSize: 13,
    fontWeight: "900",
    fontFamily: "Fredoka",
  },
  liveBannerSubtitle: {
    color: "rgba(255,244,232,0.65)",
    fontSize: 11,
    fontFamily: "Nunito",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  kicker: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.1,
    fontFamily: "Nunito",
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: -0.35,
    marginTop: 3,
    fontFamily: "Fredoka",
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#111111",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  notificationDot: {
    position: "absolute",
    right: 8,
    top: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  storyRail: { gap: 13, paddingVertical: 2, paddingRight: 12 },
  storyItem: { width: 92, alignItems: "center", gap: 6 },
  storyRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  storyImage: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  storyImageAsset: { width: "100%", height: "100%" },
  storyEmoji: { fontSize: 25 },
  storyLabel: {
    width: 92,
    minHeight: 28,
    textAlign: "center",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "800",
    fontFamily: "Nunito",
  },
  emptyStory: {
    minHeight: 60,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 13,
  },
  emptyStoryText: { flex: 1, fontSize: 12, lineHeight: 17 },
  promoWrap: { gap: 9 },
  promoRail: { gap: 10, paddingRight: 12 },
  promoSlot: { width: 350 },
  promoDots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  promoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E9DED3",
  },
  promoDotActive: { width: 20, backgroundColor: "#E20D2A" },
  promoCard: {
    width: 350,
    minHeight: 166,
    borderRadius: 26,
    padding: 15,
    gap: 5,
    overflow: "hidden",
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 3,
  },
  promoImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.34,
  },
  promoImageScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(17,17,17,0.22)",
  },
  promoIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  promoKicker: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.1,
    fontFamily: "Nunito",
  },
  promoTitle: {
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 23,
    fontFamily: "Fredoka",
  },
  promoSubtitle: { fontSize: 12, lineHeight: 16, fontFamily: "Nunito" },
  dealsSection: { gap: 10 },
  dealsHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  dealsKickerRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  dealsKicker: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.1,
    fontFamily: "Nunito",
  },
  dealsTitle: {
    fontSize: 19,
    fontWeight: "900",
    marginTop: 2,
    fontFamily: "Fredoka",
  },
  dealsStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dealsStatusText: { color: "#FFF4E8", fontSize: 10, fontWeight: "900" },
  dealsRail: { gap: 10, paddingRight: 12 },
  dealCard: {
    width: 184,
    overflow: "hidden",
    borderRadius: 22,
    shadowColor: "#1A120C",
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  dealImageWrap: {
    height: 96,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE2C4",
  },
  dealImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  dealEmoji: { fontSize: 42 },
  dealBadge: {
    position: "absolute",
    left: 9,
    top: 9,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dealBadgeText: { color: "#FFF7F5", fontSize: 10, fontWeight: "900" },
  dealCopy: { padding: 11, gap: 3 },
  dealName: { fontSize: 14, fontWeight: "900", fontFamily: "Fredoka" },
  dealSubtitle: { fontSize: 11, fontFamily: "Nunito" },
  dealFooter: {
    fontSize: 11,
    fontWeight: "800",
    marginTop: 3,
    fontFamily: "Nunito",
  },
  featureTiles: { flexDirection: "row", gap: 10 },
  featureTile: {
    flex: 1,
    minHeight: 154,
    borderRadius: 26,
    padding: 17,
    justifyContent: "flex-end",
    gap: 4,
    overflow: "hidden",
  },
  featureTileTitle: {
    color: "#FFFDF9",
    fontFamily: "Fredoka",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 17,
  },
  featureTileSubtitle: {
    color: "rgba(255,253,249,0.78)",
    fontFamily: "Nunito",
    fontSize: 13,
  },
  radar: {
    minHeight: 134,
    borderRadius: 26,
    padding: 15,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
    overflow: "hidden",
  },
  radarGrid: {
    width: 112,
    height: 104,
    position: "relative",
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#171717",
  },
  radarGridHorizontal: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 34,
    height: 1,
    backgroundColor: "#2B2B2B",
    shadowColor: "#2B2B2B",
    shadowOffset: { width: 0, height: 34 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  radarGridVertical: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 55,
    width: 1,
    backgroundColor: "#2B2B2B",
    shadowColor: "#2B2B2B",
    shadowOffset: { width: 28, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  radarRing: {
    position: "absolute",
    width: 64,
    height: 64,
    left: 24,
    top: 20,
  },
  radarRingInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
  },
  radarCoreWrap: {
    position: "absolute",
    width: 8,
    height: 8,
    left: 52,
    top: 48,
  },
  radarCore: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  radarPin: { position: "absolute", width: 9, height: 9, borderRadius: 5 },
  radarPinOne: { left: 19, top: 22 },
  radarPinTwo: { right: 15, bottom: 19 },
  radarCopy: { flex: 1, gap: 4 },
  radarKickerRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  radarKicker: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    fontFamily: "Nunito",
  },
  radarTitle: {
    color: "#FFF4E8",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 20,
    fontFamily: "Fredoka",
  },
  radarSubtitle: {
    color: "rgba(255,244,232,0.68)",
    fontSize: 11,
    lineHeight: 15,
    fontFamily: "Nunito",
  },
  searchAction: {
    minHeight: 48,
    borderRadius: 17,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  searchActionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "900",
    fontFamily: "Nunito",
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(17,17,17,0.52)",
    justifyContent: "flex-end",
  },
  notificationSheet: {
    maxHeight: "78%",
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 22,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 46,
    height: 5,
    borderRadius: 3,
    marginBottom: 16,
  },
  notificationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  notificationTitle: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.7,
    marginTop: 3,
  },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationList: { gap: 9, paddingTop: 18, paddingBottom: 18 },
  notificationItem: {
    flexDirection: "row",
    gap: 11,
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
  },
  notificationIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationBody: { flex: 1, gap: 3 },
  notificationItemTitle: { fontSize: 13, fontWeight: "900" },
  notificationItemText: { fontSize: 12, lineHeight: 17 },
  notificationHint: { fontSize: 10, fontWeight: "900", marginTop: 4 },
  emptyNotifications: {
    borderWidth: 1,
    borderRadius: 20,
    alignItems: "center",
    gap: 7,
    padding: 24,
  },
  storyViewer: { flex: 1, backgroundColor: "#111111" },
  storyProgressRow: {
    position: "absolute",
    zIndex: 4,
    top: 8,
    left: 12,
    right: 12,
    flexDirection: "row",
    gap: 4,
  },
  storyProgressTrack: {
    height: 4,
    flex: 1,
    overflow: "hidden",
    borderRadius: 2,
    backgroundColor: "rgba(255,253,249,0.22)",
  },
  storyProgressFill: {
    height: "100%",
    width: "100%",
    backgroundColor: "#FFFDF9",
  },
  storyProgressActive: { backgroundColor: "#E20D2A" },
  storyViewerHeader: {
    position: "absolute",
    zIndex: 4,
    top: 22,
    left: 16,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  storyViewerTitle: {
    color: "#FFFDF9",
    fontSize: 15,
    fontWeight: "900",
  },
  storyClose: {
    width: 44,
    height: 44,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(17,17,17,0.42)",
  },
  storyViewerMedia: { flex: 1, position: "relative" },
  storyViewerImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  storyViewerFallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#163B48",
  },
  storyViewerEmoji: { fontSize: 92 },
  storyViewerScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(17,17,17,0.34)",
  },
  storyViewerCopy: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 32,
    gap: 8,
  },
  storyViewerKicker: {
    color: "#FFC400",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  storyViewerHeadline: {
    color: "#FFFDF9",
    fontSize: 27,
    lineHeight: 31,
    fontWeight: "900",
  },
  storyViewerDescription: {
    color: "rgba(255,253,249,0.82)",
    fontSize: 13,
    lineHeight: 18,
    maxWidth: 340,
  },
  storyViewerCta: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 7,
    borderRadius: 24,
    backgroundColor: "#E20D2A",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  storyViewerCtaText: { color: "#FFF7F5", fontSize: 13, fontWeight: "900" },
  storyTapPrevious: {
    position: "absolute",
    left: 0,
    top: 72,
    bottom: 120,
    width: "32%",
  },
  storyTapNext: {
    position: "absolute",
    right: 0,
    top: 72,
    bottom: 120,
    width: "68%",
  },
}));
