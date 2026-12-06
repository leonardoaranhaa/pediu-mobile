import { MaterialIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Text,
  TextInput,
  View,
} from "react-native";
import { Pressable } from "@/components/pressable";
import { EmptyState } from "@/components/pediu/empty-state";
import { Page, PEDIU, s } from "@/components/pediu-page";
import { CustomerDock } from "@/components/customer-dock";
import { SEARCH_QUICK_CATEGORIES } from "@/lib/catalog-copy";
import { useThemedTokens, type ThemedTokens } from "@/lib/themed-tokens";
import { trpc } from "@/lib/trpc";
import { formatCatalogPrice } from "@/shared/market-units";

const PAGE_SIZE = 12;
const VERTICALS = [
  { id: "all", label: "Tudo" },
  { id: "restaurant", label: "Comida" },
  { id: "market", label: "Mercado" },
  { id: "service", label: "Serviços" },
] as const;
const QUICK = SEARCH_QUICK_CATEGORIES;

import { parseOptionalPrice } from "@/shared/pilot-ops";

function parsePrice(value: string) {
  return parseOptionalPrice(value);
}

export default function SearchScreen() {
  const PEDIU_TOKENS = useThemedTokens();
  const styles = useMemo(() => makeStyles(PEDIU_TOKENS), [PEDIU_TOKENS]);
  const params = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof params.q === "string" ? params.q : "";
  const [query, setQuery] = useState(initialQuery);
  const [vertical, setVertical] =
    useState<(typeof VERTICALS)[number]["id"]>("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [showPrice, setShowPrice] = useState(false);
  // The home sends the typed term as ?q=, so the first search must already use it.
  const [filters, setFilters] = useState({
    query: initialQuery.trim(),
    vertical: "all" as (typeof VERTICALS)[number]["id"],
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
  const hasQuery =
    filters.query.trim().length > 0 ||
    filters.vertical !== "all" ||
    filters.minPrice != null ||
    filters.maxPrice != null;

  const applyFilters = (nextQuery = query, nextVertical = vertical) => {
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
    setMinPrice("");
    setMaxPrice("");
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
            placeholder="Busque por prato, produto ou loja"
            returnKeyType="search"
            autoFocus
            placeholderTextColor={PEDIU.placeholder}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={clearSearch} hitSlop={8}>
              <MaterialIcons
                name="close"
                size={18}
                color={PEDIU_TOKENS.muted}
              />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          style={styles.tasteBtn}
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
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              accessibilityLabel="Preço mínimo (R$)"
              value={minPrice}
              onChangeText={setMinPrice}
              keyboardType="decimal-pad"
              placeholder="De (R$)"
              placeholderTextColor={PEDIU.placeholder}
              style={[s.input, { flex: 1 }]}
            />
            <TextInput
              accessibilityLabel="Preço máximo (R$)"
              value={maxPrice}
              onChangeText={setMaxPrice}
              keyboardType="decimal-pad"
              placeholder="Até (R$)"
              placeholderTextColor={PEDIU.placeholder}
              style={[s.input, { flex: 1 }]}
            />
          </View>
          <Pressable style={styles.applyBtn} onPress={() => applyFilters()}>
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

      {productsQuery.isError ? (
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

      {!productsQuery.isLoading && !products.length && hasQuery ? (
        <EmptyState
          icon="search-off"
          title={
            filters.query
              ? `Nenhum produto ou loja para "${filters.query}"`
              : "Nenhum produto com esses filtros"
          }
          body="Tente outro nome, escolha uma categoria ou limpe o filtro de preço."
          actionLabel="Limpar busca"
          onAction={clearSearch}
        />
      ) : null}

      {!productsQuery.isLoading && !products.length && !hasQuery ? (
        <Text style={s.muted}>Busque um prato, produto ou loja — ou escolha uma categoria local.</Text>
      ) : null}

      {products.map((item) => (
        <Pressable
          key={item.id}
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
            <Image source={{ uri: item.imageData }} style={styles.resultImg} />
          ) : (
            <View style={[styles.resultImg, { alignItems: "center", justifyContent: "center", backgroundColor: PEDIU_TOKENS.canvas }]}>
              <MaterialIcons name="restaurant" size={28} color={PEDIU_TOKENS.muted} />
            </View>
          )}
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.resultName} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={styles.resultMeta} numberOfLines={2}>
              {item.storeName} ·{" "}
              {item.available === 0
                ? "Esgotado"
                : item.storeOpen === false
                  ? item.nextOpenLabel || "Fechada no momento"
                  : item.storeKind === "market"
                    ? "Mercado"
                    : item.category}
              {item.flashEnabled ? " · Flash" : ""}
            </Text>
            <Text style={styles.resultPrice}>
              {formatCatalogPrice(item.price, item.saleUnit, item.packSize)}
            </Text>
          </View>
          <MaterialIcons
            name="chevron-right"
            size={22}
            color={PEDIU_TOKENS.subtle}
          />
        </Pressable>
      ))}

      {productsQuery.data?.hasMore ? (
        <Pressable
          style={styles.applyBtn}
          onPress={() => setPage((current) => current + 1)}
        >
          <Text style={styles.applyText}>Mais resultados</Text>
        </Pressable>
      ) : null}
      {page > 0 ? (
        <Pressable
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
    alignSelf: "stretch" as const,
    minHeight: 46,
    color: PEDIU_TOKENS.text,
    fontSize: 14,
    paddingVertical: 0,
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
  applyBtn: {
    minHeight: 44,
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
