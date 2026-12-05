import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { BackHandler, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Card,
  Field,
  OutlineButton,
  Page,
  PrimaryButton,
  PEDIU,
  s,
} from "@/components/pediu-page";
import { askToJoin } from "@/components/auth-prompt";
import { useAuth } from "@/hooks/use-auth";
import { cartFlashEligible, cartNoteForOrder } from "@/lib/cart";
import { cancellationPolicyCopy, deliverySummaryCopy } from "@/lib/checkout-copy";
import { confirmAction } from "@/lib/confirm";
import { friendlyUserMessage, isNetworkError, userFacingError } from "@/lib/user-message";
import { useCart } from "@/providers/cart-provider";
import { trpc } from "@/lib/trpc";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

type PaymentMethod = "pix" | "cash" | "card_credit" | "card_debit";
type Fulfillment = "standard" | "flash";

const TIP_OPTIONS = [0, 2, 5, 8] as const;

function money(value: number | string) {
  return `R$ ${Number(value).toFixed(2).replace(".", ",")}`;
}

function checkoutKey() {
  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutScreen() {
  const { isAuthenticated } = useAuth();
  const params = useLocalSearchParams<{ coupon?: string }>();
  const { items, total: estimatedTotal, hydrated, clear } = useCart();
  const flags = trpc.pediu.experience.flags.useQuery(undefined, {
    staleTime: 60_000,
  });
  const addresses = trpc.pediu.addresses.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) void addresses.refetch();
    }, [addresses.refetch, isAuthenticated]),
  );
  const [fulfillmentMode, setFulfillmentMode] = useState<"delivery" | "pickup">(
    "delivery",
  );
  const [address, setAddress] = useState("");
  const [addressId, setAddressId] = useState<number | undefined>();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [changeFor, setChangeFor] = useState("");
  const [changeError, setChangeError] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const confirmLeave = useCallback(() => {
    void confirmAction({
      title: "Sair do pedido?",
      message: "Sua sacola continua salva. O pedido ainda não foi enviado.",
      confirmText: "Sair",
      cancelText: "Continuar pedido",
      destructive: true,
    }).then((leave) => {
      if (leave) router.back();
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        confirmLeave();
        return true;
      });
      return () => subscription.remove();
    }, [confirmLeave]),
  );
  const [couponCode, setCouponCode] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("standard");
  const [tipAmount, setTipAmount] = useState(0);
  const normalizedCouponInput = couponCode.trim().toUpperCase();
  const tipEnabled = flags.data?.tip !== false;
  const flashFlagOn = flags.data?.flash !== false;
  const flashEligibleLocal = cartFlashEligible(items);
  const marketCart = items[0]?.storeKind === "market";
  const effectiveFulfillmentMode = marketCart ? "delivery" : fulfillmentMode;
  const quoteInput = useMemo(
    () => ({
      storeId: items[0]?.storeId ?? 1,
      addressId:
        effectiveFulfillmentMode === "delivery" ? addressId : undefined,
      fulfillmentMode: effectiveFulfillmentMode,
      fulfillment,
      tipAmount: tipEnabled ? tipAmount : 0,
      items: items.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        note: cartNoteForOrder(item.note),
        optionIds: item.options?.map((option) => option.id),
      })),
      couponCode: appliedCouponCode || undefined,
    }),
    [
      addressId,
      appliedCouponCode,
      effectiveFulfillmentMode,
      fulfillment,
      items,
      tipAmount,
      tipEnabled,
    ],
  );
  const quote = trpc.pediu.checkout.quote.useQuery(quoteInput, {
    enabled: isAuthenticated && hydrated && items.length > 0,
    retry: false,
    refetchOnWindowFocus: false,
    // Offline on a phone (no online detection there): keep trying so the
    // screen recovers by itself when the connection is back.
    refetchInterval: (query) => (isNetworkError(query.state.error) ? 5000 : false),
  });
  // On the web the query pauses while offline; on a phone the fetch fails.
  const quoteOffline =
    quote.fetchStatus === "paused" || (quote.isError && isNetworkError(quote.error));
  const createPix = trpc.pediu.payments.createPix.useMutation();
  const createOrder = trpc.pediu.orders.create.useMutation({
    onSuccess: async (result) => {
      let paymentId = result.paymentId;
      if (paymentMethod === "pix" && result.paymentId) {
        try {
          const pixCharge = await createPix.mutateAsync({
            orderId: result.orderId,
          });
          paymentId = pixCharge.paymentId;
        } catch {
          // The idempotent order key lets the customer safely retry PIX setup.
          return;
        }
      }
      clear();
      router.dismissAll();
      router.push({
        pathname: "/order/success",
        params: {
          orderId: String(result.orderId),
          paymentId: paymentId ? String(paymentId) : "",
          total: quote.data?.total ?? "",
        },
      });
    },
  });
  useEffect(() => {
    if (!idempotencyKey) setIdempotencyKey(checkoutKey());
  }, [idempotencyKey]);

  // A coupon passed in the link is applied once, so removing or editing it sticks.
  const linkedCoupon = useRef("");
  useEffect(() => {
    const coupon = params.coupon?.trim().toUpperCase();
    if (coupon && coupon !== linkedCoupon.current) {
      linkedCoupon.current = coupon;
      setCouponCode(coupon);
      setAppliedCouponCode(coupon);
    }
  }, [params.coupon]);

  useEffect(() => {
    const preferred =
      addresses.data?.find((item) => item.isDefault === 1) ??
      addresses.data?.[0];
    if (!address && preferred) {
      setAddressId(preferred.id);
      setAddress(
        [
          `${preferred.street}, ${preferred.number}`,
          preferred.complement,
          `${preferred.neighborhood} · ${preferred.city}/${preferred.state}`,
          preferred.postalCode,
        ]
          .filter(Boolean)
          .join(", "),
      );
    }
  }, [address, addresses.data]);

  useEffect(() => {
    if (marketCart && fulfillmentMode !== "delivery") {
      setFulfillmentMode("delivery");
    }
  }, [fulfillmentMode, marketCart]);

  useEffect(() => {
    if (paymentMethod === "card_credit" && quote.data && !quote.data.cardCredit)
      setPaymentMethod("pix");
    if (paymentMethod === "card_debit" && quote.data && !quote.data.cardDebit)
      setPaymentMethod("pix");
  }, [paymentMethod, quote.data]);

  useEffect(() => {
    if (
      fulfillment !== "flash" ||
      fulfillmentMode !== "delivery" ||
      !quote.isError
    )
      return;
    if ((quote.error?.message ?? "").toLowerCase().includes("flash"))
      setFulfillment("standard");
  }, [fulfillment, fulfillmentMode, quote.error?.message, quote.isError]);

  const applyCoupon = () => {
    if (appliedCouponCode && normalizedCouponInput === appliedCouponCode) {
      setAppliedCouponCode("");
      setCouponCode("");
      return;
    }
    if (normalizedCouponInput) setAppliedCouponCode(normalizedCouponInput);
  };
  const editCoupon = (text: string) => {
    setCouponCode(text);
    // Editing a code that was refused drops it: the quote works again and the
    // button goes back to "Aplicar" for the corrected code.
    if (appliedCouponCode && quote.isError) setAppliedCouponCode("");
  };

  const submit = () => {
    if (
      !items.length ||
      (effectiveFulfillmentMode === "delivery" && !addressId) ||
      !idempotencyKey ||
      !quote.data ||
      quote.isFetching
    )
      return;
    const changeValue = changeFor.replace(",", ".").trim();
    if (
      paymentMethod === "cash" &&
      changeValue &&
      (!/^\d+(\.\d{1,2})?$/.test(changeValue) ||
        Number(changeValue) + 0.001 < Number(quote.data.total))
    ) {
      setChangeError("O valor para troco precisa cobrir o total do pedido.");
      return;
    }
    setChangeError("");
    createOrder.mutate({
      idempotencyKey,
      storeId: quote.data.storeId,
      total: quote.data.total,
      paymentMethod,
      ...(paymentMethod === "cash" && changeValue ? { changeFor: changeValue } : {}),
      fulfillmentMode: effectiveFulfillmentMode,
      fulfillment: quote.data.fulfillment,
      tipAmount: Number(quote.data.tipAmount),
      ...(effectiveFulfillmentMode === "delivery"
        ? { addressId, deliveryAddress: address.trim() }
        : {}),
      couponCode: quote.data.couponCode,
      items: quote.data.items.map((item, index) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        note: cartNoteForOrder(items[index]?.note),
        optionIds: items[index]?.options?.map((option) => option.id) ?? item.optionIds,
      })),
    });
  };

  if (!hydrated)
    return (
      <Page title="Pedido" eyebrow="PEDIU" back onBack={confirmLeave}>
        <Card>
          <Text style={s.sectionTitle}>Restaurando pedido...</Text>
        </Card>
      </Page>
    );
  if (!isAuthenticated)
    return (
      <Page title="Pedido" eyebrow="PEDIU" back onBack={confirmLeave}>
        <Card>
          <Text style={s.sectionTitle}>Entre para continuar</Text>
          <Text style={s.muted}>
            Para fechar o pedido e acompanhar o pagamento, crie uma conta ou entre na sua.
          </Text>
          <PrimaryButton
            title="Criar conta ou entrar"
            onPress={() => askToJoin({ action: "checkout", returnTo: "/checkout" })}
          />
        </Card>
      </Page>
    );
  if (!items.length)
    return (
      <Page title="Pedido" eyebrow="PEDIU" back onBack={confirmLeave}>
        <Card>
          <Text style={s.sectionTitle}>Sua sacola está vazia</Text>
          <PrimaryButton
            title="Voltar à sacola"
            onPress={() => router.replace("/cart")}
          />
        </Card>
      </Page>
    );

  const quotedTotal = quote.data ? Number(quote.data.total) : estimatedTotal;
  const deliverySummary = deliverySummaryCopy({
    mode: effectiveFulfillmentMode,
    isFlash: quote.data?.isFlash,
    flashEtaMaxMinutes: quote.data?.flashEtaMaxMinutes,
  });
  const couponCanBeRemoved = Boolean(
    appliedCouponCode && normalizedCouponInput === appliedCouponCode,
  );

  return (
    <Page title="Finalizar pedido" eyebrow="PEDIU" back onBack={confirmLeave}>
      <Card>
        <Text style={s.sectionTitle}>Conferência do pedido</Text>
        {quote.isLoading ? (
          <Text style={s.muted}>
            Conferindo preços, disponibilidade e cupom...
          </Text>
        ) : null}
        {quoteOffline ? (
          <>
            <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontWeight: "800" }}>
              Sem conexão com a internet.
            </Text>
            <Text style={s.muted}>
              Sua sacola continua salva. Quando a conexão voltar, os valores aparecem aqui sozinhos.
            </Text>
            <OutlineButton title="Tentar de novo" onPress={() => void quote.refetch()} />
          </>
        ) : null}
        {quote.isError && !quoteOffline ? (
          <>
            <Text style={{ color: PEDIU.danger, fontSize: 13, fontWeight: "700" }}>
              {userFacingError(quote.error)}
            </Text>
            <PrimaryButton
              title="Atualizar cotação"
              onPress={() => void quote.refetch()}
            />
          </>
        ) : null}
        {quote.data ? (
          <>
            <Text style={s.muted}>Valores confirmados para este pedido.</Text>
            <View style={{ gap: 6, marginTop: 10 }}>
              {quote.data.items.map((item) => (
                <View key={item.productId} style={row}>
                  <Text style={[s.muted, { flex: 1 }]}>
                    {item.quantity} × {item.name}
                  </Text>
                  <Text style={valueStyles.value}>{money(item.lineTotal)}</Text>
                </View>
              ))}
            </View>
            <View
              style={{
                gap: 8,
                borderTopWidth: 1,
                borderTopColor: PEDIU.line,
                paddingTop: 12,
                marginTop: 12,
              }}
            >
              <View style={row}>
                <Text style={s.muted}>Subtotal</Text>
                <Text style={valueStyles.value}>{money(quote.data.subtotal)}</Text>
              </View>
              <View style={row}>
                <Text style={s.muted}>
                  {quote.data.fulfillmentMode === "pickup"
                    ? "Retirada"
                    : "Entrega"}
                </Text>
                <Text style={valueStyles.value}>{money(quote.data.deliveryFee)}</Text>
              </View>
              {Number(quote.data.discount) > 0 ? (
                <View style={row}>
                  <Text style={s.muted}>
                    Desconto{" "}
                    {quote.data.couponCode ? `(${quote.data.couponCode})` : ""}
                  </Text>
                  <Text style={{ color: PEDIU.green, fontWeight: "900" }}>
                    − {money(quote.data.discount)}
                  </Text>
                </View>
              ) : null}
              <View style={row}>
                <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
                  Total confirmado
                </Text>
                <Text
                  style={{
                    color: PEDIU.coral,
                    fontSize: 21,
                    fontWeight: "900",
                  }}
                >
                  {money(quote.data.total)}
                </Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={s.muted}>
            Total estimado: {money(estimatedTotal)}.
            {!quoteOffline && effectiveFulfillmentMode === "delivery" && !addressId
              ? " O valor final aparece quando o endereço estiver escolhido."
              : ""}
          </Text>
        )}
      </Card>
      <Card>
        <Text style={s.sectionTitle}>Cupom de desconto</Text>
        {/* Large text / narrow screen: the button wraps under the field instead of squeezing it. */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", gap: 8 }}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 170 }}>
            <Field
              label="CÓDIGO"
              value={couponCode}
              onChangeText={editCoupon}
              placeholder="Digite o código"
              autoCapitalize="characters"
            />
          </View>
          <PrimaryButton
            title={couponCanBeRemoved ? "Remover" : "Aplicar"}
            onPress={applyCoupon}
            disabled={!normalizedCouponInput && !appliedCouponCode}
          />
        </View>
        {appliedCouponCode && !quote.isError && quote.data ? (
          <Text style={{ color: PEDIU.green, fontSize: 12, fontWeight: "800" }}>
            Cupom {appliedCouponCode} validado. Desconto:{" "}
            {money(quote.data.discount)}.
          </Text>
        ) : null}
        {appliedCouponCode && quote.isError ? (
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            O cupom não foi aplicado. Remova-o ou informe outro código.
          </Text>
        ) : null}
      </Card>
      <Card>
        <Text style={s.sectionTitle}>Como receber?</Text>
        {marketCart ? (
          <Text style={s.muted}>
            Compras de mercado entram na rota Pediu Entregas: o mercado separa e
            um entregador parceiro leva até seu endereço.
          </Text>
        ) : null}
        <Text style={s.muted}>
          {effectiveFulfillmentMode === "delivery"
            ? "A taxa muda conforme o endereço escolhido. Depois que a loja aceitar, você acompanha cada etapa."
            : "A retirada não tem taxa de entrega. A loja avisa quando o pedido estiver pronto para você buscar."}
        </Text>
        {quote.data && effectiveFulfillmentMode === "delivery" ? (
          <View style={{ backgroundColor: PEDIU.peach, borderRadius: 13, padding: 11, gap: 3 }}>
            <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
              Taxa de entrega: {money(quote.data.deliveryFee)}
            </Text>
            <Text style={s.muted}>
              {quote.data.isFlash && quote.data.flashEtaMaxMinutes
                ? `Flash: previsão de até ${quote.data.flashEtaMaxMinutes} min após a confirmação.`
                : "O prazo final depende do preparo da loja e da disponibilidade de um entregador."}
            </Text>
          </View>
        ) : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(marketCart
            ? (["delivery"] as const)
            : (["delivery", "pickup"] as const)
          ).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setFulfillmentMode(mode)}
              style={{
                flex: 1,
                minHeight: 58,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor:
                  fulfillmentMode === mode ? PEDIU.coral : PEDIU.line,
                backgroundColor:
                  fulfillmentMode === mode ? PEDIU.coralSoft : PEDIU.card,
                borderRadius: 14,
                paddingHorizontal: 8,
              }}
            >
              <Text
                style={{
                  color: fulfillmentMode === mode ? PEDIU.coral : PEDIU.muted,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {mode === "delivery" ? "Entregar" : "Retirar na loja"}
              </Text>
            </Pressable>
          ))}
        </View>
        {!marketCart && effectiveFulfillmentMode === "pickup" ? (
          <Text style={s.muted}>Você receberá a confirmação quando o pedido estiver pronto para retirada.</Text>
        ) : null}
      </Card>
      <Card>
        <Text style={s.sectionTitle}>Antes de confirmar</Text>
        <View
          style={[
            checkoutStyles.infoPanel,
            { backgroundColor: PEDIU.peach, borderColor: PEDIU.line },
          ]}
        >
          <View style={[checkoutStyles.infoIcon, { backgroundColor: PEDIU.card }]}>
            <MaterialIcons name={deliverySummary.icon} size={21} color={PEDIU.coral} />
          </View>
          <View style={checkoutStyles.infoBody}>
            <Text style={s.sectionTitle}>{deliverySummary.title}</Text>
            <Text style={checkoutStyles.infoLabel}>{deliverySummary.label}</Text>
            <Text style={s.muted}>
              {quote.isLoading
                ? "Conferindo as condições reais deste endereço..."
                : deliverySummary.detail}
            </Text>
          </View>
        </View>
        <View
          style={[
            checkoutStyles.infoPanel,
            { backgroundColor: PEDIU.coralSoft, borderColor: PEDIU.line },
          ]}
        >
          <View style={[checkoutStyles.infoIcon, { backgroundColor: PEDIU.card }]}>
            <MaterialIcons name="event-busy" size={21} color={PEDIU.coral} />
          </View>
          <View style={checkoutStyles.infoBody}>
            <Text style={s.sectionTitle}>Cancelamento transparente</Text>
            {cancellationPolicyCopy.map((policy) => (
              <View key={policy.title} style={checkoutStyles.policyRow}>
                <View style={[checkoutStyles.policyDot, { backgroundColor: PEDIU.coral }]} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={checkoutStyles.policyTitle}>{policy.title}</Text>
                  <Text style={s.muted}>{policy.detail}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </Card>
      {flashFlagOn ? (
        <Card>
          <Text style={s.sectionTitle}>Pediu Flash</Text>
          <Text style={s.muted}>
            {flashEligibleLocal
              ? "Prioridade na fila da loja e do entregador. A taxa aparece depois que você escolhe o endereço."
              : "Esta loja não oferece Flash no momento."}
          </Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            {(["standard", "flash"] as const).map((option) => {
              const selected = fulfillment === option;
              const disabled =
                option === "flash" &&
                (!flashEligibleLocal || fulfillmentMode !== "delivery");
              return (
                <Pressable
                  key={option}
                  disabled={disabled}
                  onPress={() => setFulfillment(option)}
                  style={{
                    flex: 1,
                    minHeight: 52,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: selected ? PEDIU.coral : PEDIU.line,
                    backgroundColor: selected ? PEDIU.coralSoft : PEDIU.card,
                    borderRadius: 14,
                    opacity: disabled ? 0.45 : 1,
                  }}
                >
                  <Text
                    style={{
                      color: selected ? PEDIU.coral : PEDIU.muted,
                      fontWeight: "900",
                    }}
                  >
                    {option === "flash" ? "Flash" : "Padrão"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {fulfillment === "flash" && quote.data?.isFlash ? (
            <Text
              style={{ color: PEDIU.green, fontSize: 12, fontWeight: "800" }}
            >
              Flash ativo · até{" "}
              {quote.data.flashEtaMaxMinutes ?? "o prazo informado"} min
            </Text>
          ) : null}
        </Card>
      ) : null}
      {tipEnabled ? (
        <Card>
          <Text style={s.sectionTitle}>Gorjeta para a entrega</Text>
          <Text style={s.muted}>
            A gorjeta vai para quem entrega e não vira ponto do Clube.
          </Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            {TIP_OPTIONS.map((value) => (
              <Pressable
                key={value}
                onPress={() => setTipAmount(value)}
                style={{
                  flex: 1,
                  minHeight: 46,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: tipAmount === value ? PEDIU.coral : PEDIU.line,
                  backgroundColor:
                    tipAmount === value ? PEDIU.coralSoft : PEDIU.card,
                  borderRadius: 12,
                }}
              >
                <Text
                  style={{
                    color: tipAmount === value ? PEDIU.coral : PEDIU.muted,
                    fontWeight: "900",
                  }}
                >
                  {value ? money(value) : "R$ 0"}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}
      {fulfillmentMode === "delivery" ? (
        <Card>
          <Text style={s.sectionTitle}>Endereço de entrega</Text>
          {addresses.data?.length ? (
            <View style={{ gap: 8 }}>
              {addresses.data.map((saved) => {
                const label = [
                  `${saved.street}, ${saved.number}`,
                  saved.complement,
                  `${saved.neighborhood} · ${saved.city}/${saved.state}`,
                  saved.postalCode,
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <Pressable
                    key={saved.id}
                    onPress={() => {
                      setAddressId(saved.id);
                      setAddress(label);
                    }}
                    style={{
                      borderWidth: 1,
                      borderColor:
                        addressId === saved.id ? PEDIU.coral : PEDIU.line,
                      backgroundColor:
                        addressId === saved.id ? PEDIU.coralSoft : PEDIU.card,
                      borderRadius: 14,
                      padding: 12,
                      gap: 3,
                    }}
                  >
                    <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>
                      {saved.label}
                      {saved.isDefault ? " · Padrão" : ""}
                    </Text>
                    <Text style={s.muted}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Field
            label="ENDEREÇO ESCOLHIDO"
            value={address}
            onChangeText={() => undefined}
            placeholder="Escolha um endereço salvo com ponto no mapa"
            multiline
            editable={false}
          />
          {/* Secondary once there is an address: "Confirmar pedido" stays the main action. */}
          {addresses.data?.length ? (
            <OutlineButton
              title="Adicionar ou corrigir endereço"
              onPress={() => router.push("/account/addresses")}
            />
          ) : (
            <PrimaryButton
              title="Cadastrar endereço"
              onPress={() => router.push("/account/addresses")}
            />
          )}
          <Text style={s.muted}>
            A entrega usa um endereço salvo, com um ponto no mapa. Se o ponto
            faltar, abra o endereço e marque a porta no mapa.
          </Text>
          {addresses.data?.some(
            (saved) =>
              saved.id === addressId && (!saved.latitude || !saved.longitude),
          ) ? (
            <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
              Este endereço ainda não tem um ponto no mapa. Abra Meus endereços
              e salve de novo, ou use o GPS.
            </Text>
          ) : null}
          {addresses.isError ? (
            <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
              {addresses.error.message}
            </Text>
          ) : null}
        </Card>
      ) : null}
      <Card>
        <Text style={s.sectionTitle}>Pagamento</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(
            [
              ["pix", "PIX"],
              ["cash", "Dinheiro"],
              ...(quote.data?.cardCredit
                ? ([["card_credit", "Crédito na entrega"]] as const)
                : []),
              ...(quote.data?.cardDebit
                ? ([["card_debit", "Débito na entrega"]] as const)
                : []),
            ] as const
          ).map(([method, label]) => (
            <Pressable
              key={method}
              onPress={() => setPaymentMethod(method)}
              style={{
                minWidth: "46%",
                flexGrow: 1,
                minHeight: 58,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor:
                  paymentMethod === method ? PEDIU.coral : PEDIU.line,
                backgroundColor:
                  paymentMethod === method ? PEDIU.coralSoft : PEDIU.card,
                borderRadius: 14,
                paddingHorizontal: 8,
              }}
            >
              <Text
                style={{
                  color: paymentMethod === method ? PEDIU.coral : PEDIU.muted,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        {paymentMethod === "card_credit" || paymentMethod === "card_debit" ? (
          <Text style={s.muted}>O motoboy leva a maquininha. Você paga na entrega.</Text>
        ) : null}
        {quote.data?.feeMode === "distance" ? (
          <Text style={s.muted}>
            A taxa usa o valor fixo da loja mais a distância até o endereço
            {quote.data.distanceKm ? ` (${quote.data.distanceKm.replace(".", ",")} km)` : ""}.
          </Text>
        ) : null}
        {paymentMethod === "cash" ? (
          <Field
            label="TROCO PARA QUANTO?"
            value={changeFor}
            onChangeText={setChangeFor}
            placeholder="Ex.: 50,00. Deixe em branco se não precisar."
            keyboardType="decimal-pad"
          />
        ) : null}
        {changeError ? <Text style={{ color: PEDIU.danger, fontSize: 12 }}>{changeError}</Text> : null}
      </Card>
      <Card>
        <Text style={s.sectionTitle}>Confirmação</Text>
        <Text style={s.muted}>
          Total deste pedido: {money(quotedTotal)}.
        </Text>
        {createOrder.error ? (
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            {friendlyUserMessage(createOrder.error.message)}
          </Text>
        ) : null}
        {createPix.error ? (
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            Não foi possível gerar o PIX. O pedido já foi salvo; tente confirmar novamente.
          </Text>
        ) : null}
        <PrimaryButton
          title={
            createOrder.isPending
              ? "Criando pedido..."
              : createPix.isPending
                ? "Gerando PIX..."
                : "Confirmar pedido"
          }
          onPress={submit}
          disabled={
            createOrder.isPending ||
            createPix.isPending ||
            quote.isFetching ||
            !quote.data ||
            (fulfillmentMode === "delivery" && !addressId)
          }
        />
      </Card>
    </Page>
  );
}

const row = {
  flexDirection: "row" as const,
  justifyContent: "space-between" as const,
  gap: 12,
};
// Prices never wrap: the label next to them takes the remaining width.
const valueStyles = themedStyleSheet(() => ({ value: { color: PEDIU.ink, fontWeight: "800" as const, flexShrink: 0 } }));
const checkoutStyles = themedStyleSheet(() => ({
  infoPanel: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    borderWidth: 1,
    borderRadius: 19,
    padding: 13,
  },
  infoIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBody: { flex: 1, gap: 5 },
  infoLabel: { color: PEDIU.coral, fontSize: 13, fontWeight: "900" },
  policyRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  policyDot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  policyTitle: { color: PEDIU.ink, fontSize: 12, fontWeight: "900" },
}));
