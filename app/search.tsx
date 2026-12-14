import { MaterialIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { isLargeText } from "@/lib/large-text";
import { Pressable } from "@/components/pressable";
import { OrdersOfflineNotice, useOrdersOffline } from "@/components/orders-offline-notice";
import { EmptyState } from "@/components/pediu/empty-state";
import { Page, PEDIU, s } from "@/components/pediu-page";
import { CustomerDock } from "@/components/customer-dock";
import { productIconName, SEARCH_QUICK_CATEGORIES } from "@/lib/catalog-copy";
import { useThemedTokens, type ThemedTokens } from "@/lib/themed-tokens";
import { trpc } from "@/lib/trpc";
import { formatCatalogPrice } from "@/shared/market-units";
import { parseOptionalPrice } from "@/shared/pilot-ops";

const PAGE_SIZE = 12;
const VERTICALS = [
  { id: "all", label: "Tudo" },
  { id: "restaurant", label: "Comida" },
  { id: "market", label: "Mercado" },
  { id: "service", label: "Serviços" },
] as const;
const QUICK = SEARCH_QUICK_CATEGORIES;
type VerticalId = (typeof VERTICALS)[number]["id"];

function verticalFromParam(value?: string | string[]): VerticalId {
  const id = Array.isArray(value) ? value[0] : value;
  return VERTICALS.find((item) => item.id === id)?.id ?? "all";
}


function parsePrice(value: string) {
  return parseOptionalPrice(value);
}

/** Why a typed price band cannot be used, or null when it can. */
function priceBandError(min: string, max: string) {
  const from = parsePrice(min);
  const to = parsePrice(max);
  if (min.trim() && from === undefined) return 'Confira o valor em "De": use só números, como 10 ou 10,50.';
  if (max.trim() && to === undefined) return 'Confira o valor em "Até": use só números, como 30 ou 29,90.';
  if (from !== undefined && to !== undefined && from > to)
    return `"De" (${min.trim()}) está maior que "Até" (${max.trim()}). Troque os valores para buscar.`;
  return null;
}

export default function SearchScreen() {
  const PEDIU_TOKENS = useThemedTokens();
  const styles = useMemo(() => makeStyles(PEDIU_TOKENS), [PEDIU_TOKENS]);
  const params = useLocalSearchParams<{ q?: string; vertical?: string }>();
  const initialQuery = typeof params.q === "string" ? params.q : "";
  // The vertical lives in the URL too, so going back to the Busca keeps
  // "Mercado" instead of falling back to "Tudo" (QA R4-25).
  const initialVertical = verticalFromParam(params.vertical);
  const [query, setQuery] = useState(initialQuery);
  const [vertical, setVertical] =
    useState<VerticalId>(initialVertical);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [showPrice, setShowPrice] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const largeText = isLargeText(windowWidth, fontScale);
  // The home sends the typed term as ?q=, so the first search must already use it.
  const [filters, setFilters] = useState({
    query: initialQuery.trim(),
    vertical: initialVertical,
    minPrice: undefined as number | undefined,
    maxPrice: undefined as number | undefined,
  });
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (!initialQuery) return;
    setQuery(initialQuery);
    setPage(0);
    setFilters((current) => ({ ...current, query: initialQuery.trim() }));
  }, [initialQuery]);

  // Filter while typing, after a short pause (Enter still applies at once).
  useEffect(() => {
    const term = query.trim();
    if (term === filters.query) return;
    const timer = setTimeout(() => {
      setPage(0);
      setFilters((current) => ({ ...current, query: term }));
    }, 350);
    return () => clearTimeout(timer);
  }, [query, filters.query]);

  const flashHint = filters.query.trim().toLowerCase() === "flash";
  const productsQuery = trpc.pediu.marketplace.search.useQuery(
    {
      query: flashHint ? undefined : filters.query || undefined,
      flash: flashHint || undefined,
      vertical: filters.vertical === "all" ? undefined : filters.vertical,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    // Keep the last results on screen while the next term loads.
    { staleTime: 30_000, refetchOnWindowFocus: false, placeholderData: (previous) => previous },
  );

  const products = productsQuery.data?.items ?? [];
  const offline = useOrdersOffline(productsQuery);
  const priceFilterOn = filters.minPrice != null || filters.maxPrice != null;
  const hasQuery =
    filters.query.trim().length > 0 ||
    filters.vertical !== "all" ||
    filters.minPrice != null ||
    filters.maxPrice != null;

  const applyFilters = (nextQuery = query, nextVertical = vertical) => {
    // An inverted or unreadable band would only say "nothing found" (R2-71).
    const bandError = priceBandError(minPrice, maxPrice);
    setPriceError(bandError);
    if (bandError) {
      setShowPrice(true);
      return;
    }
    setPage(0);
    setFilters({
      query: nextQuery.trim(),
      vertical: nextVertical,
      minPrice: parsePrice(minPrice),
      maxPrice: parsePrice(maxPrice),
    });
  };

  const clearSearch = () => {
    setQuery("");
    setVertical("all");
    router.setParams({ vertical: undefined });
    setMinPrice("");
    setMaxPrice("");
    setPriceError(null);
    setPage(0);
    setFilters({
      query: "",
      vertical: "all",
      minPrice: undefined,
      maxPrice: undefined,
    });
  };

  return (
    <Page
      title="Buscar"
      eyebrow="DESCUBRA"
      dock={
        <CustomerDock
          items={[
            { id: "discover", label: "Início", icon: "home-filled", a11y: "Abrir início", selected: false, onPress: () => router.replace("/(tabs)") },
            { id: "search", label: "Busca", icon: "search", a11y: "Abrir busca", selected: true, onPress: () => undefined },
            {
              id: "orders",
              label: "Pedidos",
              icon: "receipt-long",
              a11y: "Abrir pedidos",
              selected: false,
              onPress: () => router.replace({ pathname: "/(tabs)", params: { tab: "orders" } }),
            },
            {
              id: "profile",
              label: "Perfil",
              icon: "person",
              a11y: "Abrir perfil",
              selected: false,
              onPress: () => router.replace({ pathname: "/(tabs)", params: { tab: "profile" } }),
            },
          ]}
        />
      }
    >
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={20} color={PEDIU_TOKENS.muted} />
          <TextInput
            accessibilityLabel="Buscar"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => applyFilters()}
            // Large text: a shorter example that fits instead of "Prato, produto o…" (QA R4-22).
            placeholder={largeText ? "Prato ou loja" : "Prato, produto ou loja"}
            numberOfLines={1}
            returnKeyType="search"
            autoFocus
            placeholderTextColor={PEDIU.placeholder}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable
              onPress={clearSearch}
              accessibilityRole="button"
              accessibilityLabel="Limpar busca"
              style={styles.clearBtn}
            >
              <MaterialIcons
                name="close"
                size={20}
                color={PEDIU_TOKENS.muted}
              />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          style={styles.tasteBtn}
          accessibilityRole="button"
          accessibilityLabel="Descobrir pelo gosto"
          onPress={() => router.push("/taste")}
        >
          <MaterialIcons
            name="auto-awesome"
            size={20}
            color={PEDIU_TOKENS.accentFg}
          />
        </Pressable>
      </View>

      <View style={styles.chipRow}>
        {VERTICALS.map((item) => {
          const on = vertical === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                setVertical(item.id);
                router.setParams({ vertical: item.id === "all" ? undefined : item.id });
                applyFilters(query, item.id);
              }}
              accessibilityState={{ selected: on }}
              style={styles.chipTarget}
            >
              <View style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {item.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setShowPrice((v) => !v)}
          accessibilityState={{ expanded: showPrice }}
          style={styles.chipTarget}
        >
          <View style={[styles.chip, showPrice && styles.chipOn]}>
            <MaterialIcons
              name="tune"
              size={14}
              color={showPrice ? PEDIU_TOKENS.primaryFg : PEDIU_TOKENS.muted}
            />
            <Text style={[styles.chipText, showPrice && styles.chipTextOn]}>
              Preço
            </Text>
          </View>
        </Pressable>
      </View>

      {showPrice ? (
        <View style={styles.priceCard}>
          <Text style={styles.priceTitle}>Faixa de preço</Text>
          <Text style={s.muted}>Use valores em reais. Deixe um campo vazio para não limitar aquele lado.</Text>
          {/* Side by side, each may shrink (the web input's own width pushed "Até" off
              screen); stacked with large text (R2-21). */}
          <View style={{ flexDirection: fontScale > 1.2 ? "column" : "row", gap: 8 }}>
            <TextInput
              accessibilityLabel="Preço mínimo (R$)"
              value={minPrice}
              onChangeText={(value) => {
                setMinPrice(value);
                setPriceError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="De (R$)"
              placeholderTextColor={PEDIU.placeholder}
              style={[s.input, fontScale > 1.2 ? null : styles.priceInput]}
            />
            <TextInput
              accessibilityLabel="Preço máximo (R$)"
              value={maxPrice}
              onChangeText={(value) => {
                setMaxPrice(value);
                setPriceError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="Até (R$)"
              placeholderTextColor={PEDIU.placeholder}
              style={[s.input, fontScale > 1.2 ? null : styles.priceInput]}
            />
          </View>
          {priceError ? (
            <Text accessibilityLiveRegion="polite" style={styles.priceError}>
              {priceError}
            </Text>
          ) : null}
          <Pressable style={styles.applyBtn} accessibilityRole="button" onPress={() => applyFilters()}>
            <Text style={styles.applyText}>Aplicar</Text>
          </Pressable>
        </View>
      ) : null}

      {!hasQuery ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.sectionLabel}>Atalhos</Text>
          <View style={styles.chipRow}>
            {QUICK.map((item) => (
              <Pressable
                key={item}
                onPress={() => {
                  setQuery(item);
                  applyFilters(item);
                }}
                style={styles.chipTarget}
              >
                <View style={styles.quickChip}>
                  <Text style={styles.quickText}>{item}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {flashHint ? (
        <View style={styles.flashBanner}>
          <MaterialIcons name="bolt" size={16} color={PEDIU_TOKENS.accentFg} />
          <Text style={styles.flashBannerText}>
            Flash — lojas com entrega rápida perto de você.
          </Text>
        </View>
      ) : null}

      {/* Without internet the last results stay on screen: say they may be old (R2-12). */}
      <OrdersOfflineNotice
        query={productsQuery}
        body="A busca mostra os últimos resultados que carregaram. Ela atualiza sozinha quando a conexão voltar."
      />

      {productsQuery.isError && !offline ? (
        <EmptyState
          icon="wifi-off"
          title="Não foi possível buscar"
          body="Tente de novo em instantes."
          actionLabel="Tentar novamente"
          onAction={() => void productsQuery.refetch()}
        />
      ) : null}

      {productsQuery.isLoading ? (
        <ActivityIndicator color={PEDIU.coral} />
      ) : null}

      {!productsQuery.isLoading && !productsQuery.isError && !offline && !products.length && hasQuery ? (
        <EmptyState
          icon="search-off"
          title={
            filters.query
              ? `Nenhum produto ou loja para "${filters.query}"`
              : "Nenhum produto com esses filtros"
          }
          body={
            priceFilterOn
              ? "Tente outro nome, outra categoria ou uma faixa de preço maior."
              : "Tente outro nome ou escolha outra categoria."
          }
          actionLabel="Limpar busca"
          onAction={clearSearch}
        />
      ) : null}

      {!productsQuery.isLoading && !products.length && !hasQuery ? (
        <Text style={s.muted}>Busque um prato, produto ou loja — ou escolha uma categoria local.</Text>
      ) : null}

      {products.map((item) => {
        const meta = [
          item.storeName,
          item.available === 0
            ? "Esgotado"
            : item.storeOpen === false
              ? item.nextOpenLabel || "Fechada no momento"
              : item.storeKind === "market"
                ? "Mercado"
                : item.category,
          item.flashEnabled ? "Flash" : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const price = formatCatalogPrice(item.price, item.saleUnit, item.packSize);
        return (
        <Pressable
          key={item.id}
          // Read with pauses, not "Pizza margherita (Loja 2)Loja 2 · PizzaR$ 42,00" (QA R3-37).
          accessibilityLabel={`${item.name}. ${meta}. ${price}`}
          onPress={() =>
            router.push({
              pathname: "/product/[id]",
              params: { id: String(item.id) },
            })
          }
          style={({ pressed }) => [
            styles.resultCard,
            pressed && { opacity: 0.92 },
          ]}
        >
          {item.imageData ? (
            <Image source={{ uri: item.imageData }} style={[styles.resultImg, largeText && styles.resultImgSmall]} />
          ) : (
            <View style={[styles.resultImg, largeText && styles.resultImgSmall, { alignItems: "center", justifyContent: "center", backgroundColor: PEDIU_TOKENS.canvas }]}>
              <MaterialIcons name={productIconName(item.category, item.storeKind)} size={28} color={PEDIU_TOKENS.muted} />
            </View>
          )}
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.resultName} numberOfLines={largeText ? 3 : 2}>
              {item.name}
            </Text>
            <Text style={styles.resultMeta} numberOfLines={2}>
              {meta}
            </Text>
            <Text style={styles.resultPrice}>{price}</Text>
          </View>
          {/* Large text: the arrow and a smaller photo leave the name room for its two lines (QA R3-70). */}
          {largeText ? null : (
            <MaterialIcons
              name="chevron-right"
              size={22}
              color={PEDIU_TOKENS.subtle}
            />
          )}
        </Pressable>
        );
      })}

      {productsQuery.data?.hasMore ? (
        <Pressable
          accessibilityRole="button"
          style={styles.applyBtn}
          onPress={() => setPage((current) => current + 1)}
        >
          <Text style={styles.applyText}>Mais resultados</Text>
        </Pressable>
      ) : null}
      {page > 0 ? (
        <Pressable
          accessibilityRole="button"
          style={{ minHeight: 48, justifyContent: "center" }}
          onPress={() => setPage((current) => Math.max(0, current - 1))}
        >
          <Text
            style={{
              color: PEDIU.coral,
              fontWeight: "900",
              textAlign: "center",
            }}
          >
            Resultados anteriores
          </Text>
        </Pressable>
      ) : null}
    </Page>
  );
}

// Built per theme: fixed light-theme colors left Search white in dark mode.
const makeStyles = (PEDIU_TOKENS: ThemedTokens) => ({
  searchRow: {
    flexDirection: "row" as const,
    gap: 8,
    alignItems: "center" as const,
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    height: 50,
    borderRadius: 999,
    backgroundColor: PEDIU_TOKENS.surface,
    borderWidth: 1,
    borderColor: PEDIU_TOKENS.line,
    paddingHorizontal: 14,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    // Lets the field shrink: its own width pushed the hint under the sparkle button.
    minWidth: 0,
    alignSelf: "stretch" as const,
    minHeight: 48,
    color: PEDIU_TOKENS.text,
    fontSize: 14,
    paddingVertical: 0,
    // The pill is the field: no second rectangular focus outline inside it on the web.
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
  },
  clearBtn: {
    width: 48,
    height: 48,
    marginRight: -12,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  tasteBtn: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: PEDIU_TOKENS.accent,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  chipRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, columnGap: 8, rowGap: 0 },
  // 48dp touch target around the 36dp chip.
  chipTarget: { minHeight: 48, justifyContent: "center" as const },
  chip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: PEDIU_TOKENS.surface,
    borderWidth: 1,
    borderColor: PEDIU_TOKENS.line,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 4,
  },
  chipOn: {
    backgroundColor: PEDIU_TOKENS.primary,
    borderColor: PEDIU_TOKENS.primary,
  },
  chipText: {
    color: PEDIU_TOKENS.muted,
    fontSize: 12,
    fontWeight: "700" as const,
  },
  chipTextOn: { color: PEDIU_TOKENS.primaryFg },
  priceCard: {
    backgroundColor: PEDIU_TOKENS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PEDIU_TOKENS.line,
    padding: 14,
    gap: 10,
  },
  priceTitle: {
    color: PEDIU_TOKENS.text,
    fontSize: 14,
    fontWeight: "800" as const,
  },
  priceInput: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  priceError: { color: PEDIU_TOKENS.error, fontSize: 13, fontWeight: "700" as const },
  applyBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: PEDIU_TOKENS.primary,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  applyText: {
    color: PEDIU_TOKENS.primaryFg,
    fontWeight: "800" as const,
    fontSize: 13,
  },
  sectionLabel: {
    color: PEDIU_TOKENS.text,
    fontSize: 14,
    fontWeight: "800" as const,
  },
  quickChip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: PEDIU_TOKENS.surface2,
    borderWidth: 1,
    borderColor: PEDIU_TOKENS.line,
    justifyContent: "center" as const,
  },
  quickText: {
    color: PEDIU_TOKENS.text,
    fontSize: 12,
    fontWeight: "700" as const,
  },
  flashBanner: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 8,
    backgroundColor: PEDIU_TOKENS.accent,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  flashBannerText: {
    color: PEDIU_TOKENS.accentFg,
    fontSize: 12,
    fontWeight: "700" as const,
    flex: 1,
  },
  resultCard: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 12,
    backgroundColor: PEDIU_TOKENS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PEDIU_TOKENS.line,
    padding: 10,
  },
  resultImg: { width: 64, height: 64, borderRadius: 16 },
  resultImgSmall: { width: 48, height: 48, borderRadius: 12 },
  resultName: {
    color: PEDIU_TOKENS.text,
    fontSize: 14,
    fontWeight: "800" as const,
  },
  resultMeta: { color: PEDIU_TOKENS.muted, fontSize: 12 },
  resultPrice: {
    color: PEDIU_TOKENS.primary,
    fontSize: 14,
    fontWeight: "900" as const,
    marginTop: 2,
  },
});
