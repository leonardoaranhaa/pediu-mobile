import { useMemo, useRef, useState } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams, router, useNavigation } from "expo-router";
import { CommonActions } from "@react-navigation/native";
import { askToJoin } from "@/components/auth-prompt";
import { Page, Card, PrimaryButton, PEDIU, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/providers/cart-provider";
import {
  missingOptionChoice,
  selectedOptionChoices,
  toggleOptionChoice,
  type OptionSelection,
} from "@/lib/option-selection";
import { OptionGroupPicker } from "@/components/option-group-picker";
import { formatCatalogPrice, unitSubtitle } from "@/shared/market-units";
import { formatMoney } from "@/shared/pilot-ops";
import { announceCartAdded, cartAddedMessage } from "@/lib/cart-feedback";
import { addOrOfferBagSwap } from "@/lib/cart-swap";
import { cartLineKey, cartQuantityLabel, weightStepNote } from "@/lib/cart";
import { rememberProductDraft, takeProductDraft } from "@/lib/product-draft";
import { productEmoji, productIconName } from "@/lib/catalog-copy";

export default function ProductDetailPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const navigation = useNavigation();
  const productId = Number(id);
  const query = trpc.pediu.marketplace.detail.useQuery(
    { productId },
    { enabled: Number.isInteger(productId) && productId > 0 },
  );
  const { isAuthenticated } = useAuth();
  const { addItem, items: cartItems } = useCart();
  // Choices made before signing in come back with the visitor (R2-86).
  const [draft] = useState(() => takeProductDraft(productId));
  const [quantity, setQuantity] = useState(draft?.quantity ?? 1);
  const [notice, setNotice] = useState(
    draft ? "Suas escolhas continuam aqui. Toque em Adicionar para pôr na sacola." : "",
  );
  // Nothing starts selected: the customer picks every add-on themselves.
  const [selected, setSelected] = useState<OptionSelection>(draft?.selected ?? {});
  // A required group left empty is outlined and scrolled into view on "Adicionar".
  const [missingGroupId, setMissingGroupId] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);
  const groupY = useRef<Record<number, number>>({});

  const detail = query.data;
  const product = detail?.product;
  const extra = useMemo(() => {
    if (!detail) return 0;
    return selectedOptionChoices(detail.options, selected).reduce(
      (sum, { choice }) => sum + Number(choice.priceDelta ?? 0),
      0,
    );
  }, [detail, selected]);

  if (!Number.isInteger(productId) || productId <= 0)
    return (
      <Page title="Produto" eyebrow="CATÁLOGO">
        <Card>
          <Text style={s.sectionTitle}>Produto inválido</Text>
          <Text style={s.muted}>Não foi possível identificar o produto solicitado.</Text>
        </Card>
      </Page>
    );
  if (query.isLoading)
    return (
      <Page title="Produto" eyebrow="CATÁLOGO">
        <Card>
          <Text style={s.sectionTitle}>Carregando produto...</Text>
          <Text style={s.muted}>Buscando disponibilidade e preço atuais.</Text>
        </Card>
      </Page>
    );
  if (query.isError || !detail || !product)
    return (
      <Page title="Produto" eyebrow="CATÁLOGO">
        <Card>
          <Text style={s.sectionTitle}>Produto indisponível</Text>
          <Text style={s.muted}>O produto pode ter sido removido ou estar indisponível.</Text>
        </Card>
      </Page>
    );

  const unitPrice = Number(product.price) + extra;
  const storeClosed = detail.storeOpen === false;
  const canAdd = !storeClosed && Boolean(product.available);
  const chosen = selectedOptionChoices(detail.options, selected).map(({ group, choice }) => ({
    id: choice.id,
    groupId: group.id,
    groupName: group.name,
    name: choice.name,
    priceDelta: String(choice.priceDelta),
  }));

  const addToCart = async () => {
    if (storeClosed) {
      setNotice(detail.nextOpenLabel ?? "Esta loja está fechada agora.");
      return;
    }
    const missing = missingOptionChoice(detail.options, selected);
    if (missing) {
      setNotice(missing.message);
      setMissingGroupId(missing.group.id);
      const y = groupY.current[missing.group.id];
      if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
      return;
    }
    if (!isAuthenticated) {
      rememberProductDraft(product.id, { selected, quantity });
      askToJoin({ action: "cart", returnTo: `/product/${product.id}` });
      return;
    }
    const cartProduct = {
        id: product.id,
        storeId: product.storeId,
        name: product.name,
        storeName: detail.storeName,
        category: product.category,
        description: product.description,
        price: unitPrice.toFixed(2),
        deliveryFee: String(detail.deliveryFee ?? "0.00"),
        storeKind: detail.storeKind,
        flashEnabled: Boolean(detail.flashEnabled),
        saleUnit: product.saleUnit,
        packSize: product.packSize,
        options: chosen,
        emoji: productEmoji(product.category, detail.storeKind),
    };
    const lineKey = cartLineKey(cartProduct);
    const alreadyInBag = cartItems.find((item) => cartLineKey(item) === lineKey)?.quantity ?? 0;
    // Another store's items in the bag: offer to swap the bag instead of only refusing (R2-23).
    const result = await addOrOfferBagSwap(
      (options) => addItem(cartProduct, quantity, options),
      product.name,
    );
    if (result.cancelled) {
      setNotice("Sua sacola continua como estava.");
      return;
    }
    if (!result.ok) {
      setNotice(result.error ?? "Não foi possível adicionar o produto.");
      return;
    }
    announceCartAdded(cartAddedMessage(quantity, product.name, product.saleUnit, alreadyInBag));
    // Opened from a link there is nothing to go back to: show the store instead of
    // landing on the home with "?id=" left in the address (QA R3-79). A link
    // puts the home under the product with the same "id", so clear it there too.
    const state = navigation.getState();
    const below = state ? state.routes[state.index - 1] : undefined;
    const openedByLink =
      below?.name === "(tabs)" && (below.params as { id?: string } | undefined)?.id === String(id);
    if (openedByLink && below) {
      navigation.dispatch({ ...CommonActions.setParams({ id: undefined }), source: below.key });
      router.replace({ pathname: "/store/[id]", params: { id: String(product.storeId) } });
    } else if (router.canGoBack()) router.back();
    else router.replace({ pathname: "/store/[id]", params: { id: String(product.storeId) } });
  };

  return (
    <Page
      title={detail.storeName}
      eyebrow="PRODUTO"
      back
      scrollRef={scrollRef}
      dock={
        <View style={{ marginHorizontal: 16, marginBottom: 8, gap: 8 }}>
          {notice ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{
                color: missingGroupId != null ? PEDIU.danger : PEDIU.ink,
                backgroundColor: PEDIU.card,
                borderColor: missingGroupId != null ? PEDIU.danger : PEDIU.line,
                borderWidth: 1,
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 8,
                fontWeight: "800",
                textAlign: "center",
              }}
            >
              {notice}
            </Text>
          ) : null}
          <PrimaryButton
            title={storeClosed ? "Loja fechada" : product.available ? "Adicionar" : "Esgotado"}
            onPress={() => void addToCart()}
            disabled={!canAdd}
            icon={canAdd ? "add-shopping-cart" : null}
          />
        </View>
      }
    >
      <Card>
        {product.imageData ? (
          <Image source={{ uri: product.imageData }} style={{ width: "100%", height: 180, borderRadius: 18 }} />
        ) : (
          <View style={{ width: "100%", height: 180, borderRadius: 18, backgroundColor: PEDIU.coralSoft, alignItems: "center", justifyContent: "center" }}>
            <MaterialIcons name={productIconName(product.category, detail.storeKind)} size={42} color={PEDIU.coral} />
          </View>
        )}
        <Text style={s.sectionTitle}>{product.name}</Text>
        <Text style={s.muted}>{product.description || "Produto disponível para pedido."}</Text>
        <Text style={{ color: PEDIU.coral, fontSize: 22, fontWeight: "900" }}>
          {formatMoney(unitPrice)}
        </Text>
        {extra > 0 ? (
          <Text style={s.muted}>
            Preço base {formatCatalogPrice(product.price, product.saleUnit, product.packSize)} + adicionais
          </Text>
        ) : unitSubtitle(product.saleUnit, product.packSize) ? (
          <Text style={s.muted}>{unitSubtitle(product.saleUnit, product.packSize)}</Text>
        ) : null}
        {storeClosed ? (
          <Text style={{ color: PEDIU.coral, fontWeight: "900" }}>
            {detail.nextOpenLabel ?? "Fechada no momento"}
          </Text>
        ) : (
          <Text style={s.muted}>
            {product.available ? "Disponível agora" : "Esgotado"} · {product.category}
          </Text>
        )}
      </Card>
      {detail.options.map((group) => (
        <View
          key={group.id}
          onLayout={(event) => {
            groupY.current[group.id] = event.nativeEvent.layout.y;
          }}
          style={
            missingGroupId === group.id
              ? { borderWidth: 2, borderColor: PEDIU.danger, borderRadius: 30 }
              : undefined
          }
        >
        <Card>
          {missingGroupId === group.id ? (
            <Text style={{ color: PEDIU.danger, fontWeight: "900" }}>Obrigatório: escolha uma opção abaixo.</Text>
          ) : null}
          <OptionGroupPicker
            group={group}
            selection={selected}
            titleStyle={s.sectionTitle}
            palette={{
              accent: PEDIU.coral,
              accentSoft: PEDIU.coralSoft,
              line: PEDIU.line,
              surface: PEDIU.card,
              ink: PEDIU.ink,
              muted: PEDIU.muted,
            }}
            onToggle={(choiceId) => {
              const result = toggleOptionChoice(selected, group, choiceId);
              setSelected(result.selection);
              setNotice(result.notice ?? "");
              if (missingGroupId === group.id) setMissingGroupId(null);
            }}
          />
        </Card>
        </View>
      ))}
      <Card>
        <Text style={s.sectionTitle}>Quantidade</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Diminuir quantidade"
            accessibilityState={{ disabled: !canAdd || quantity <= 1 }}
            disabled={!canAdd || quantity <= 1}
            onPress={() => setQuantity((current) => Math.max(1, current - 1))}
            style={{ width: 48, height: 48, borderRadius: 14, borderWidth: 1, borderColor: PEDIU.line, alignItems: "center", justifyContent: "center", opacity: !canAdd || quantity <= 1 ? 0.4 : 1 }}
          >
            <Text style={{ color: PEDIU.ink, fontSize: 22, fontWeight: "900" }}>−</Text>
          </Pressable>
          {/* "2 kg", not a bare "2", for an item sold by weight (QA R4-24, R3-35). */}
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: PEDIU.ink, fontSize: 22, fontWeight: "900" }}
          >
            {cartQuantityLabel({ quantity, saleUnit: product.saleUnit })}
          </Text>
          {/* Sold out or closed: nothing to add, so the quantity stays put (R2-71). */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aumentar quantidade"
            accessibilityState={{ disabled: !canAdd || quantity >= 50 }}
            disabled={!canAdd || quantity >= 50}
            onPress={() => setQuantity((current) => Math.min(50, current + 1))}
            style={{ width: 48, height: 48, borderRadius: 14, borderWidth: 1, borderColor: PEDIU.line, alignItems: "center", justifyContent: "center", opacity: !canAdd || quantity >= 50 ? 0.4 : 1 }}
          >
            <Text style={{ color: PEDIU.ink, fontSize: 22, fontWeight: "900" }}>+</Text>
          </Pressable>
        </View>
        {weightStepNote(product.saleUnit) ? <Text style={s.muted}>{weightStepNote(product.saleUnit)}</Text> : null}
      </Card>
    </Page>
  );
}
