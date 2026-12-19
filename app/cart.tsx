import { Text, TextInput, useWindowDimensions, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { HomeSkeleton } from "@/components/ui/skeleton";
import { router } from "expo-router";
import {
  Card,
  OutlineButton,
  Page,
  PEDIU,
  PrimaryButton,
  s,
} from "@/components/pediu-page";
import { themedStyleSheet } from "@/lib/themed-style-sheet";
import { askToJoin } from "@/components/auth-prompt";
import { useAuth } from "@/hooks/use-auth";
import { useCheckoutDraft } from "@/hooks/use-checkout-draft";
import {
  CART_WEIGHT_NOTE,
  cartLineByMeasure,
  cartLineKey,
  cartOptionsLabel,
  cartQuantityLabel,
  cartUnitPriceLabel,
} from "@/lib/cart";
import { useCart } from "@/providers/cart-provider";
import { useCartAvailability } from "@/hooks/use-cart-availability";
import { brl } from "@/lib/order-copy";
import { trpc } from "@/lib/trpc";
import { savedCouponNote } from "@/lib/checkout-copy";

const money = (value: number) => brl(value);

export default function CartPage() {
  const { isAuthenticated, loading, user } = useAuth();
  const {
    items,
    hydrated,
    error,
    subtotal,
    deliveryFee,
    total,
    itemCount,
    updateQuantity,
    updateNote,
    removeItem,
    clear,
    replacedBag,
    undoReplace,
    dismissReplaced,
  } = useCart();
  // The coupon chosen at checkout stays saved for this store: the bag says so,
  // so the estimate without it does not look like the coupon was lost (QA R3-41).
  const savedCoupon = useCheckoutDraft(user?.id, items[0]?.storeId).draft?.couponCode;
  // The coupon's minimum, so the bag does not promise a discount that will not apply (QA R4-20).
  const publicCoupons = trpc.pediu.coupons.available.useQuery(undefined, { enabled: Boolean(savedCoupon), staleTime: 5 * 60_000 });
  const ownedCoupons = trpc.pediu.loyalty.coupons.useQuery(undefined, { enabled: Boolean(savedCoupon) && isAuthenticated });
  const savedCouponRules = savedCoupon
    ? [...(ownedCoupons.data ?? []), ...(publicCoupons.data ?? [])].find(
        (coupon) => coupon.code.toUpperCase() === savedCoupon.toUpperCase(),
      )
    : undefined;
  const { width, fontScale } = useWindowDimensions();
  // Large text or a narrow screen: the line total goes under the name, so the
  // name keeps the width and is not broken in two ("X- / Burguer") (R2-75).
  const compactLine = (width > 0 && width < 360) || fontScale > 1.15;
  // Items the store switched off or sold out since they went into the bag.
  const { unavailableIds, unavailableItems } = useCartAvailability(
    items,
    isAuthenticated && hydrated,
  );

  if (loading || !hydrated)
    return (
      <Page title="Sua sacola" eyebrow="PEDIDO" back>
        <HomeSkeleton />
      </Page>
    );
  if (!isAuthenticated)
    return (
      <Page title="Sua sacola" eyebrow="PEDIDO" back>
        <Card>
          <Text style={{ fontSize: 40 }}>🔐</Text>
          <Text style={s.sectionTitle}>Entre para ver sua sacola</Text>
          <Text style={s.muted}>
            Olhar as lojas é livre. A sacola fica na sua conta para o pedido não se misturar com o de outra pessoa.
          </Text>
          <PrimaryButton
            title="Criar conta ou entrar"
            onPress={() => askToJoin({ action: "cart", returnTo: "/cart" })}
          />
          <OutlineButton
            title="Continuar descobrindo"
            onPress={() => router.replace("/(tabs)" as never)}
          />
        </Card>
      </Page>
    );

  return (
    <Page title="Sua sacola" eyebrow="PEDIDO" back>
      {replacedBag ? (
        // The swap can be undone: the old bag comes back as it was (QA R3-36).
        <Card>
          <Text accessibilityLiveRegion="polite" style={s.sectionTitle}>
            Você trocou a sacola
          </Text>
          <Text style={s.muted}>
            {replacedBag.itemCount === 1 ? "1 item" : `${replacedBag.itemCount} itens`} de{" "}
            {replacedBag.storeName} {replacedBag.itemCount === 1 ? "saiu" : "saíram"} da sacola.
          </Text>
          <OutlineButton
            title={`Desfazer e voltar para ${replacedBag.storeName}`}
            onPress={undoReplace}
          />
          <Pressable onPress={dismissReplaced} style={styles.textButton}>
            <Text style={{ color: PEDIU.coral, fontWeight: "800" }}>Manter a sacola nova</Text>
          </Pressable>
        </Card>
      ) : null}
      {error ? (
        <Card>
          <Text style={{ color: PEDIU.danger, fontWeight: "800" }}>{error}</Text>
        </Card>
      ) : null}
      {!items.length ? (
        <Card>
          <Text style={{ fontSize: 40 }}>🛍️</Text>
          <Text style={s.sectionTitle}>Sua sacola está vazia</Text>
          <Text style={s.muted}>
            Abra um produto no catálogo e adicione itens para começar.
          </Text>
          <PrimaryButton
            title="Explorar produtos"
            onPress={() => router.replace("/(tabs)" as never)}
          />
        </Card>
      ) : null}
      {items.length ? (
        <Card>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View>
              <Text style={s.sectionTitle}>{items[0].storeName}</Text>
              <Text style={s.muted}>{itemCount === 1 ? "1 item" : `${itemCount} itens`}</Text>
            </View>
            <Pressable
              onPress={clear}
              accessibilityLabel="Limpar sacola"
              style={styles.textButton}
            >
              <Text style={{ color: PEDIU.coral, fontWeight: "900" }}>
                Limpar
              </Text>
            </Pressable>
          </View>
          {items.map((item) => (
            <View
              key={cartLineKey(item)}
              style={{
                gap: 8,
                paddingVertical: 13,
                borderTopWidth: 1,
                borderTopColor: PEDIU.line,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                {compactLine ? null : <Text style={{ fontSize: 28 }}>{item.emoji ?? "🍽️"}</Text>}
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={s.sectionTitle}>{item.name}</Text>
                  {unavailableIds.has(item.id) ? (
                    <Text accessibilityLiveRegion="polite" style={styles.soldOut}>
                      Esgotado. Tire da sacola para continuar o pedido.
                    </Text>
                  ) : null}
                  {item.options?.length ? (
                    <Text style={s.muted}>
                      {cartOptionsLabel(item.options)}
                    </Text>
                  ) : null}
                  <Text style={s.muted}>{cartUnitPriceLabel(item)}</Text>
                  {compactLine ? (
                    <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
                      Total: {money(Number(item.price) * item.quantity)}
                    </Text>
                  ) : null}
                </View>
                {compactLine ? null : (
                  <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
                    {money(Number(item.price) * item.quantity)}
                  </Text>
                )}
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: -7 }}
              >
                <Pressable
                  onPress={() => updateQuantity(cartLineKey(item), item.quantity - 1)}
                  accessibilityLabel={`Diminuir ${item.name}`}
                  style={styles.stepTarget}
                >
                  <View style={styles.stepBox}>
                    <Text style={styles.stepText}>−</Text>
                  </View>
                </Pressable>
                <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
                  {cartQuantityLabel(item)}
                </Text>
                <Pressable
                  onPress={() => updateQuantity(cartLineKey(item), item.quantity + 1)}
                  accessibilityLabel={`Aumentar ${item.name}`}
                  disabled={unavailableIds.has(item.id)}
                  style={[styles.stepTarget, unavailableIds.has(item.id) ? { opacity: 0.35 } : null]}
                >
                  <View style={styles.stepBox}>
                    <Text style={styles.stepText}>+</Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => removeItem(cartLineKey(item))}
                  accessibilityLabel={`Remover ${item.name}`}
                  style={[styles.textButton, { marginLeft: "auto" }]}
                >
                  <Text style={{ color: PEDIU.coral, fontWeight: "800" }}>
                    Remover
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={item.note ?? ""}
                onChangeText={(note) => updateNote(cartLineKey(item), note)}
                // Short enough to show whole with large text (QA R3-70); the label names the item.
                placeholder="Observação (opcional)"
                accessibilityLabel={`Observação para ${item.name} (opcional)`}
                placeholderTextColor={PEDIU.placeholder}
                style={{
                  borderWidth: 1,
                  borderColor: PEDIU.line,
                  borderRadius: 12,
                  padding: 10,
                  minHeight: 48,
                  color: PEDIU.ink,
                  backgroundColor: PEDIU.canvas,
                }}
              />
            </View>
          ))}
        </Card>
      ) : null}
      {items.length ? (
        <Card>
          <Text style={s.sectionTitle}>Resumo</Text>
          <View style={{ gap: 8 }}>
            <View style={row}>
              <Text style={s.muted}>Subtotal</Text>
              <Text style={styles.value}>{money(subtotal)}</Text>
            </View>
            <View style={row}>
              <Text style={s.muted}>Entrega</Text>
              <Text style={styles.value}>{money(deliveryFee)}</Text>
            </View>
            <View style={[row, { marginTop: 5 }]}>
              <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
                Total estimado
              </Text>
              <Text
                style={{ color: PEDIU.coral, fontSize: 19, fontWeight: "900" }}
              >
                {money(total)}
              </Text>
            </View>
          </View>
          <Text style={s.muted}>
            O valor final é confirmado na hora de fechar o pedido.
          </Text>
          {savedCoupon ? (
            <Text style={{ color: PEDIU.ink, fontWeight: "800" }}>
              {savedCouponNote(savedCoupon, subtotal, savedCouponRules)}
            </Text>
          ) : null}
          {items.some(cartLineByMeasure) ? <Text style={s.muted}>{CART_WEIGHT_NOTE}</Text> : null}
          {unavailableItems.length ? (
            <Text accessibilityLiveRegion="polite" style={styles.soldOut}>
              {unavailableItems.length === 1
                ? `${unavailableItems[0].name} esgotou. Tire o item da sacola para continuar.`
                : `${unavailableItems.map((item) => item.name).join(", ")} esgotaram. Tire esses itens da sacola para continuar.`}
            </Text>
          ) : null}
          <PrimaryButton
            title="Continuar o pedido"
            disabled={unavailableItems.length > 0}
            onPress={() => router.push("/checkout")}
          />
          <OutlineButton
            title="Continuar escolhendo"
            // Back to the store of the items; dismissTo pops to it when it is
            // already open below, otherwise it opens it.
            onPress={() => router.dismissTo(`/store/${items[0].storeId}` as never)}
          />
        </Card>
      ) : null}
    </Page>
  );
}

const row = {
  flexDirection: "row" as const,
  justifyContent: "space-between" as const,
  alignItems: "center" as const,
};
const styles = themedStyleSheet(() => ({
  value: { color: PEDIU.ink, fontWeight: "800" as const },
  // 48dp touch targets around the smaller visible controls.
  stepTarget: { width: 48, height: 48, alignItems: "center" as const, justifyContent: "center" as const },
  stepBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: PEDIU.line,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  stepText: { color: PEDIU.ink, fontSize: 18, fontWeight: "900" as const },
  soldOut: { color: PEDIU.danger, fontSize: 14, fontWeight: "800" as const },
  textButton: {
    minWidth: 48,
    minHeight: 48,
    marginVertical: -12,
    paddingHorizontal: 4,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
}));
