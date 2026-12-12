import { MaterialIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProductExtrasFields, type ProductExtras } from "@/components/product-extras-fields";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, Share, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { edgeModalProps } from "@/components/edge-modal";
import { SellerDock } from "@/components/seller-dock";
import { EmptyState } from "@/components/pediu/empty-state";
import { useAuth } from "@/hooks/use-auth";
import { confirmAction, showMessage } from "@/lib/confirm";
import { trpc } from "@/lib/trpc";
import { StoreReviewBanner } from "@/components/store-review-banner";
import {
  Card,
  Field,
  Page,
  PrimaryButton,
  Row,
  s,
  PEDIU,
} from "@/components/pediu-page";
import {
  MARKET_CATEGORY_SUGGESTIONS,
  MERCHANT_CATEGORY_SUGGESTIONS,
  catalogPlaceholder,
  defaultProductCategory,
} from "@/lib/catalog-copy";
import { formatCatalogPrice, SALE_UNITS, SALE_UNIT_LABELS, suggestedSaleUnitForCategory, type SaleUnit } from "@/shared/market-units";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

export default function SellerCatalogPage() {
  const { user } = useAuth();
  const store = trpc.pediu.stores.mine.useQuery(undefined, { enabled: Boolean(user) });
  const products = trpc.pediu.products.mine.useQuery({ storeId: store.data?.id ?? 0 }, { enabled: Boolean(store.data?.id), refetchInterval: 15_000 });
  const isMarket = store.data?.kind === "market";
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [saleUnit, setSaleUnit] = useState<SaleUnit>("unit");
  const [packSize, setPackSize] = useState("");
  const [extras, setExtras] = useState<ProductExtras>({});
  const [seed, setSeed] = useState(0);
  const [initialExtras, setInitialExtras] = useState<ProductExtras | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [keyboard, setKeyboard] = useState(0);
  const insets = useSafeAreaInsets();
  const [inventoryTracked, setInventoryTracked] = useState(false);
  const [stockQuantity, setStockQuantity] = useState(0);
  const [formError, setFormError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const loadedId = useRef<number | null>(null);
  const utils = trpc.useUtils();
  // Opened from the Cardápio tab with ?edit=<id>: start in that product's editor.
  const params = useLocalSearchParams<{ edit?: string }>();
  const openedFromParam = useRef<string | null>(null);
  const detail = trpc.pediu.products.detail.useQuery(
    { productId: editingId ?? 0 },
    { enabled: Boolean(editingId) },
  );

  const unitOptions = useMemo(() => SALE_UNITS, []);
  const categorySuggestions = isMarket ? MARKET_CATEGORY_SUGGESTIONS : MERCHANT_CATEGORY_SUGGESTIONS;
  // The store's usual category; empty for the first product, so the owner picks
  // one instead of keeping a wrong guess like "Lanches" (QA R3-14).
  const defaultCategory = defaultProductCategory(products.data);

  useEffect(() => {
    if (store.data?.id && !category.trim() && !editingId) setCategory(defaultCategory);
  }, [category, defaultCategory, editingId, store.data?.id]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (event) => {
      setKeyboard(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (!editingId || !detail.data || detail.data.id !== editingId) return;
    if (loadedId.current === editingId) return;
    loadedId.current = editingId;
    setName(detail.data.name);
    setCategory(detail.data.category);
    setDescription(detail.data.description ?? "");
    setPrice(String(detail.data.price).replace(".", ","));
    setSaleUnit(detail.data.saleUnit);
    setPackSize(detail.data.packSize ? String(detail.data.packSize) : "");
    setInventoryTracked(detail.data.inventoryTracked === 1);
    setStockQuantity(detail.data.stockQuantity);
    setInitialExtras({
      imageData: detail.data.imageData ?? undefined,
      // Load every group: saving replaces all of them, so dropping one here would delete it.
      optionGroups: detail.data.options.length
        ? detail.data.options.map((group) => ({
            name: group.name,
            required: group.required === 1,
            minChoices: group.minChoices,
            maxChoices: group.maxChoices,
            choices: group.choices.map((choice) => ({
              name: choice.name,
              priceDelta: String(choice.priceDelta),
            })),
          }))
        : undefined,
    });
    setSeed((value) => value + 1);
    setSavedNotice("");
    setFormError("");
  }, [detail.data, editingId]);

  useEffect(() => {
    const wanted = params.edit;
    if (!wanted || openedFromParam.current === wanted || !products.data) return;
    const product = products.data.find((item) => String(item.id) === wanted);
    if (!product) return;
    openedFromParam.current = wanted;
    loadedId.current = null;
    setEditingLabel(product.name);
    setEditingId(product.id);
    setFormOpen(true);
  }, [params.edit, products.data]);

  // Opened from the Cardápio tab to edit one product: saving or cancelling goes
  // back to that tab, not to this separate Vitrine screen (QA R3-12).
  const returnToCardapio = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: "/(tabs)", params: { sellerTab: "catalog" } } as never);
  };
  const openedFromTab = () => Boolean(params.edit) && openedFromParam.current === params.edit;
  const closeComposer = () => {
    if (openedFromTab()) {
      setFormOpen(false);
      returnToCardapio();
      return;
    }
    setFormOpen(false);
    setEditingId(null);
    setEditingLabel("");
    setName("");
    setDescription("");
    setPrice("");
    setExtras({});
    setInitialExtras(null);
    loadedId.current = null;
    setFormError("");
  };
  const openNew = () => {
    loadedId.current = null;
    setEditingId(null);
    setEditingLabel("");
    setName("");
    setCategory(defaultCategory);
    setDescription("");
    setPrice("");
    setSaleUnit(suggestedSaleUnitForCategory(isMarket ? "Hortifruti" : "Geral", store.data?.kind));
    setPackSize("");
    setExtras({});
    setInitialExtras(null);
    setInventoryTracked(false);
    setStockQuantity(0);
    setSeed((value) => value + 1);
    setFormError("");
    setSavedNotice("");
    setFormOpen(true);
  };
  const resetForm = () => {
    setName("");
    setCategory(defaultCategory);
    setDescription("");
    setPrice("");
    setSaleUnit(suggestedSaleUnitForCategory(isMarket ? "Hortifruti" : "Geral", store.data?.kind));
    setPackSize("");
    setExtras({});
    setInitialExtras(null);
    setEditingId(null);
    setInventoryTracked(false);
    setStockQuantity(0);
    loadedId.current = null;
    setSeed((value) => value + 1);
    setFormError("");
    setFormOpen(false);
    setSavedNotice("Produto salvo.");
    void products.refetch();
    void utils.pediu.products.mine.invalidate();
    if (openedFromTab()) returnToCardapio();
  };
  const create = trpc.pediu.products.create.useMutation({
    onSuccess: resetForm,
    onError: (error) => setFormError(error.message),
  });
  const update = trpc.pediu.products.update.useMutation({
    onSuccess: () => {
      // The editor reads this cache; without this a second edit would start from the old values
      // (and saving would write them back).
      void utils.pediu.products.detail.invalidate();
      void utils.pediu.marketplace.detail.invalidate();
      resetForm();
    },
    onError: (error) => setFormError(error.message),
  });
  const archive = trpc.pediu.products.archive.useMutation({
    onSuccess: () => {
      closeComposer();
      setSavedNotice("Produto arquivado. Ele saiu do cardápio.");
      void products.refetch();
    },
    onError: (error) => showMessage({ title: "Não foi possível arquivar", message: error.message }),
  });
  const confirmArchive = (product: { id: number; name: string }) => {
    void confirmAction({
      title: "Arquivar produto?",
      message: `${product.name} sai do cardápio e dos anúncios. Pedidos antigos continuam com o nome.`,
      confirmText: "Arquivar",
      cancelText: "Cancelar",
      destructive: true,
    }).then((confirmed) => {
      if (confirmed) archive.mutate({ productId: product.id });
    });
  };
  const availability = trpc.pediu.products.availability.useMutation({ onSuccess: () => void products.refetch() });

  const publish = async () => {
    if (!store.data) return;
    const available = (products.data ?? []).filter((product) => product.available);
    const lines = available.length
      ? available.map((product) => `• ${product.name} — ${formatCatalogPrice(product.price, product.saleUnit, product.packSize)}`).join("\n")
      : "Catálogo em atualização.";
    await Share.share({ title: `Catálogo ${store.data.name}`, message: `${store.data.name}\n\nPeça pelo Pediu:\n${lines}` });
  };

  const dirty = Boolean(
    name.trim() || description.trim() || price.trim() || extras.imageData || extras.optionGroups?.length,
  );
  const leave = () => {
    if (!dirty) {
      router.back();
      return;
    }
    void confirmAction({
      title: "Sair sem salvar?",
      message: "O que você preencheu neste produto será perdido.",
      confirmText: "Sair",
      cancelText: "Continuar editando",
      destructive: true,
    }).then((leaveAnyway) => {
      if (leaveAnyway) router.back();
    });
  };
  const saveProduct = () => {
    const normalized = price.replace(",", ".").trim();
    const pack = packSize.replace(",", ".").trim();
    if (name.trim().length < 2) {
      setFormError("Diga o nome do produto.");
      return;
    }
    if (category.trim().length < 2) {
      setFormError("Escolha uma categoria.");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
      setFormError("Informe o preço, como 25,00.");
      return;
    }
    if (!store.data?.id) return;
    setFormError("");
    const payload = {
      name: name.trim(),
      category: category.trim(),
      description: description.trim() || undefined,
      price: normalized,
      saleUnit: isMarket ? saleUnit : "unit" as const,
      packSize: pack && /^\d+(\.\d{1,3})?$/.test(pack) ? pack : null,
      imageData: extras.imageData ?? (editingId ? initialExtras?.imageData ?? null : undefined),
      optionGroups: extras.optionGroups ?? [],
      inventoryTracked,
      stockQuantity,
    };
    if (editingId) update.mutate({ productId: editingId, ...payload });
    else create.mutate({ storeId: store.data.id, ...payload, imageData: extras.imageData });
  };

  return (
    <Page
      title="Catálogo"
      eyebrow="VITRINE"
      onBack={leave}
      dock={<SellerDock active="catalog" />}
      action={<MaterialIcons name="inventory-2" size={22} color={PEDIU.coral} />}
    >
      <StoreReviewBanner />
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>{isMarket ? "MERCADO · UNIDADES" : "VITRINE DA LOJA"}</Text>
        <Text style={styles.heroTitle}>{store.data?.name ?? "Catálogo"}</Text>
        <Text style={styles.heroBody}>
          {isMarket
            ? "Publique itens com unidade (kg, cx, un). O preço unitário aparece igual para o cliente."
            : "Publique produtos e controle disponibilidade. Divulgue o catálogo ativo em um toque."}
        </Text>
      </View>
      <Card>
        <Text style={s.sectionTitle}>Novo produto</Text>
        <Text style={s.muted}>O formulário abre nesta tela, acima da lista, para o teclado não cobrir o preço.</Text>
        <PrimaryButton title="Adicionar produto" onPress={openNew} disabled={!store.data?.id} />
        {savedNotice ? <Text style={{ color: PEDIU.green, fontSize: 12, fontWeight: "800" }}>{savedNotice}</Text> : null}
      </Card>
      <Modal
        visible={formOpen}
        animationType="slide"
        onRequestClose={closeComposer}
        {...edgeModalProps}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: PEDIU.canvas }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + keyboard + 28,
              gap: 12,
            }}
          >
            <Text style={s.sectionTitle}>
              {editingId ? `Editando: ${editingLabel || name}` : "Novo produto"}
            </Text>
            <Pressable accessibilityRole="button" onPress={closeComposer} style={{ alignSelf: "flex-start", minHeight: 48, justifyContent: "center", paddingRight: 16 }}>
              <Text style={{ color: PEDIU.coral, fontWeight: "800" }}>{editingId ? "Cancelar edição" : "Cancelar"}</Text>
            </Pressable>
        <Field label="NOME DO PRODUTO" value={name} onChangeText={setName} placeholder={isMarket ? catalogPlaceholder.marketName : catalogPlaceholder.productName} />
        <Field
          label="CATEGORIA"
          value={category}
          onChangeText={(value) => {
            setCategory(value);
            if (isMarket) setSaleUnit(suggestedSaleUnitForCategory(value, "market"));
          }}
          placeholder={catalogPlaceholder.category}
        />
        <View style={{ gap: 8 }}>
          <Text style={s.label}>CATEGORIAS LOCAIS</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {categorySuggestions.map((suggestion) => {
              const selected = category.trim().toLowerCase() === suggestion.toLowerCase();
              return (
                <Pressable
                  key={suggestion}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setCategory(suggestion);
                    if (isMarket) setSaleUnit(suggestedSaleUnitForCategory(suggestion, "market"));
                  }}
                  style={{
                    borderWidth: 1,
                    borderColor: selected ? THEMED_TOKENS.primary : THEMED_TOKENS.line,
                    backgroundColor: selected ? THEMED_TOKENS.primary : THEMED_TOKENS.surface,
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    minHeight: 48,
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: selected ? THEMED_TOKENS.primaryFg : THEMED_TOKENS.muted, fontSize: 11, fontWeight: "800" }}>
                    {suggestion}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={s.muted}>Você também pode digitar uma categoria própria.</Text>
        </View>
        <Field label="DESCRIÇÃO" value={description} onChangeText={setDescription} placeholder={catalogPlaceholder.description} multiline />
        <Field label="PREÇO (R$)" value={price} onChangeText={setPrice} placeholder={catalogPlaceholder.price} keyboardType="decimal-pad" />
        <ProductExtrasFields key={seed} seed={seed} initial={initialExtras} onChange={setExtras} />
        {isMarket ? (
          <>
            <Text style={s.label}>UNIDADE DE VENDA</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {unitOptions.map((unit) => {
                const on = saleUnit === unit;
                return (
                  <Pressable
                    key={unit}
                    accessibilityState={{ selected: on }}
                    onPress={() => setSaleUnit(unit)}
                    style={{
                      minHeight: 48,
                      paddingHorizontal: 12,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: on ? PEDIU.coral : PEDIU.line,
                      backgroundColor: on ? PEDIU.coral : PEDIU.card,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: on ? PEDIU.onPrimary : PEDIU.muted, fontWeight: "700", fontSize: 12 }}>
                      {SALE_UNIT_LABELS[unit]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label="TAMANHO DO PACOTE (OPCIONAL)"
              value={packSize}
              onChangeText={setPackSize}
              placeholder={saleUnit === "pack" ? "Ex.: 12 unidades" : saleUnit === "kg" ? "Ex.: 0,5 kg" : "Ex.: 1 unidade"}
              keyboardType="decimal-pad"
            />
          </>
        ) : null}
        <PrimaryButton
          title={create.isPending || update.isPending ? "Salvando..." : editingId ? "Salvar alterações" : "Adicionar produto"}
          disabled={create.isPending || update.isPending || !store.data?.id}
          onPress={saveProduct}
        />
        {formError ? <Text style={{ color: PEDIU.danger, fontSize: 12 }}>{formError}</Text> : null}
        {editingId ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => confirmArchive({ id: editingId, name: editingLabel || name })}
            style={{ alignSelf: "flex-start", minHeight: 48, justifyContent: "center", paddingRight: 16 }}
          >
            <Text style={{ color: PEDIU.danger, fontWeight: "800" }}>Arquivar produto</Text>
          </Pressable>
        ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={s.sectionTitle}>Produtos publicados</Text>
          <Text style={s.muted}>{products.data?.length ?? 0} {(products.data?.length ?? 0) === 1 ? "item" : "itens"}</Text>
        </View>
        {products.isLoading ? <Text style={s.muted}>Carregando catálogo...</Text> : null}
        {products.isError ? <Text style={{ color: PEDIU.danger, fontSize: 12 }}>{products.error.message}</Text> : null}
        {!products.isLoading && !products.data?.length ? (
          <EmptyState
            icon="inventory-2"
            title="Sua vitrine ainda está vazia"
            body={isMarket ? "Cadastre o primeiro item e informe se a venda é por unidade, quilo ou pacote." : "Cadastre o primeiro produto para começar a receber pedidos."}
          />
        ) : null}
        {products.data?.map((product) => (
          <Row
            key={product.id}
            icon="inventory-2"
            title={product.name}
            subtitle={`${product.category} · ${formatCatalogPrice(product.price, product.saleUnit, product.packSize)}${product.description ? ` · ${product.description}` : ""} · toque para editar`}
            onPress={() => {
              loadedId.current = null;
              setEditingLabel(product.name);
              setEditingId(product.id);
              setFormOpen(true);
            }}
            actions={
              <>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityLabel={`${product.name} disponível`}
                  accessibilityState={{ checked: Boolean(product.available) }}
                  aria-checked={Boolean(product.available)}
                  onPress={() => availability.mutate({ productId: product.id, available: !product.available })}
                  style={CATALOG_ACTION}
                >
                  <Text style={{ color: product.available ? PEDIU.green : PEDIU.danger, fontWeight: "900", fontSize: 11 }}>
                    {product.available ? "DISPONÍVEL" : "ESGOTADO"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Arquivar ${product.name}`}
                  onPress={() => confirmArchive(product)}
                  style={CATALOG_ACTION}
                >
                  <Text style={{ color: PEDIU.danger, fontWeight: "800", fontSize: 11 }}>ARQUIVAR</Text>
                </Pressable>
              </>
            }
          />
        ))}
      </Card>
      <Card>
        <Row icon="campaign" title="Divulgar catálogo" subtitle="Compartilhe os produtos ativos da sua loja" onPress={() => void publish()} />
      </Card>
    </Page>
  );
}

const styles = themedStyleSheet(() => ({
  hero: {
    backgroundColor: THEMED_TOKENS.ink,
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  heroEyebrow: {
    color: THEMED_TOKENS.accent,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: THEMED_TOKENS.white,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  heroBody: {
    color: "rgba(255,244,232,0.72)",
    fontSize: 12,
    lineHeight: 18,
  },
}));

// 48dp targets for the per-product actions beside each catalog row.
const CATALOG_ACTION = { minHeight: 48, minWidth: 48, paddingHorizontal: 6, alignItems: "flex-end" as const, justifyContent: "center" as const };
