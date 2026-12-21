import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fiadoMoney, fiadoShortDate } from "@/lib/fiado-copy";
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
import { useCartAvailability } from "@/hooks/use-cart-availability";
import { useCheckoutDraft } from "@/hooks/use-checkout-draft";
import { useIsOnline } from "@/hooks/use-is-online";
import {
  CART_WEIGHT_NOTE,
  cartFlashEligible,
  cartLineByMeasure,
  cartLineKey,
  cartNoteForOrder,
  cartLineLabel,
} from "@/lib/cart";
import { brl } from "@/lib/order-copy";
import { cancellationPolicyCopy, deliverySummaryCopy } from "@/lib/checkout-copy";
import { confirmAction } from "@/lib/confirm";
import { friendlyUserMessage, isNetworkError, userFacingError } from "@/lib/user-message";
import { useCart } from "@/providers/cart-provider";
import { trpc } from "@/lib/trpc";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

type PaymentMethod = "pix" | "cash" | "card_credit" | "card_debit" | "fiado";
type Fulfillment = "standard" | "flash";

const TIP_OPTIONS = [0, 2, 5, 8] as const;

// Non-breaking space: with large text "R$" and the value never split (QA R2-68).
const money = (value: number | string) => brl(value);

/** Said when the order could not be sent because there is no internet (R1-16, R2-33). */
const OFFLINE_ORDER_NOTICE =
  "Sem conexão com a internet. Seu pedido ainda não foi enviado. Confira sua rede e toque em Confirmar pedido de novo.";

function checkoutKey() {
  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutScreen() {
  const { isAuthenticated, user } = useAuth();
  const params = useLocalSearchParams<{ coupon?: string }>();
  const { items, total: estimatedTotal, hydrated, clear, removeItem } = useCart();
  const online = useIsOnline();
  const { unavailableItems } = useCartAvailability(items, isAuthenticated && hydrated);
  const checkoutDraft = useCheckoutDraft(user?.id, items[0]?.storeId);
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
  const [showPolicy, setShowPolicy] = useState(false);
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
    // Changing tip, payment or coupon keeps the summary on screen while it updates.
    placeholderData: (previous) => previous,
  });
  // On the web the query pauses while offline; on a phone the fetch fails.
  const quoteOffline =
    quote.fetchStatus === "paused" || (quote.isError && isNetworkError(quote.error));
  // One tap = one order: taps that land before the button re-renders as
  // disabled are ignored, and only the first success navigates (QA R2-88).
  const submittingRef = useRef(false);
  const navigatedRef = useRef(false);
  const [submitNotice, setSubmitNotice] = useState("");
  useEffect(() => {
    if (online) setSubmitNotice("");
  }, [online]);
  // "always": offline the request fails at once and the screen says so,
  // instead of waiting in silence and sending the order later (R2-33).
  const createPix = trpc.pediu.payments.createPix.useMutation({ networkMode: "always" });
  const utils = trpc.useUtils();
  // The order was created (now or by an earlier tap whose answer was lost):
  // set up the PIX, then leave the checkout for the success screen.
  const finishOrder = async (result: {
    orderId: number;
    paymentId: number | null;
    total?: string;
  }) => {
    let paymentId = result.paymentId;
    if (paymentMethod === "pix" && result.paymentId) {
      try {
        const pixCharge = await createPix.mutateAsync({
          orderId: result.orderId,
        });
        paymentId = pixCharge.paymentId;
      } catch {
        // The idempotent order key lets the customer safely retry PIX setup.
        submittingRef.current = false;
        return;
      }
    }
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    checkoutDraft.clear();
    clear();
    const success = {
      pathname: "/order/success" as const,
      params: {
        orderId: String(result.orderId),
        paymentId: paymentId ? String(paymentId) : "",
        total: result.total ?? quote.data?.total ?? "",
      },
    };
    // After a reload the checkout is the only screen: dismissing it first left the
    // customer on Início with an empty bag and no word on the order (QA R4-02).
    if (router.canDismiss()) {
      router.dismissAll();
      router.push(success);
    } else {
      router.replace(success);
    }
  };
  // When the answer to "Confirmar pedido" is lost, or the checkout comes back
  // with the key of an earlier attempt, ask the server whether that order
  // exists before letting the customer send it again (QA R3-47).
  const [recovery, setRecovery] = useState<{
    reason: "lost" | "resume";
    state: "checking" | "not_found";
    /** The check itself has no connection yet; it keeps trying (QA R4-02). */
    offline?: boolean;
  } | null>(null);
  const createOrder = trpc.pediu.orders.create.useMutation({
    networkMode: "always",
    onError: (error) => {
      submittingRef.current = false;
      if (isNetworkError(error)) setRecovery({ reason: "lost", state: "checking" });
    },
    onSuccess: (result) => finishOrder(result),
  });
  useEffect(() => {
    if (recovery?.state !== "checking" || !idempotencyKey) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let slow: ReturnType<typeof setTimeout> | undefined;
    const markOffline = () =>
      setRecovery((current) =>
        current && current.state === "checking" && !current.offline
          ? { ...current, offline: true }
          : current,
      );
    const check = () => {
      // On the web the check waits, paused, while offline instead of failing:
      // after a few seconds without an answer, say so anyway (QA R4-02, round 5).
      slow = setTimeout(markOffline, 6000);
      utils.pediu.orders.byCheckoutKey
        .fetch({ idempotencyKey }, { staleTime: 0 })
        .then((placed) => {
          if (slow) clearTimeout(slow);
          if (!active) return;
          if (placed) {
            void finishOrder(placed);
            return;
          }
          setRecovery((current) =>
            current?.reason === "lost" ? { reason: "lost", state: "not_found" } : null,
          );
        })
        .catch(() => {
          // Still no connection: say so and ask again in a moment.
          if (slow) clearTimeout(slow);
          if (!active) return;
          markOffline();
          retry = setTimeout(check, 5000);
        });
    };
    check();
    return () => {
      active = false;
      if (retry) clearTimeout(retry);
      if (slow) clearTimeout(slow);
    };
    // finishOrder reads the latest screen state; the check runs once per attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idempotencyKey, recovery?.state, recovery?.reason]);

  // The browser already knows it is offline: no need to wait for the check.
  useEffect(() => {
    if (online || recovery?.state !== "checking" || recovery.offline) return;
    setRecovery((current) => (current && current.state === "checking" ? { ...current, offline: true } : current));
  }, [online, recovery?.state, recovery?.offline]);

  // Choices saved on this device (payment, tip, coupon...) come back after a
  // reload or a trip to the bag (QA R2-19, R2-34). A coupon in the link wins.
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    if (!checkoutDraft.loaded || draftReady) return;
    const saved = checkoutDraft.draft;
    if (saved) {
      setPaymentMethod(saved.paymentMethod);
      setTipAmount(saved.tipAmount);
      setFulfillment(saved.fulfillment);
      setFulfillmentMode(saved.fulfillmentMode);
      setChangeFor(saved.changeFor);
      if (saved.idempotencyKey) {
        setIdempotencyKey(saved.idempotencyKey);
        setRecovery({ reason: "resume", state: "checking" });
      }
      if (saved.couponCode && !params.coupon) {
        setCouponCode(saved.couponCode);
        setAppliedCouponCode(saved.couponCode);
      }
    }
    // A new key only once the saved one is known, so a reload never trades it.
    if (!saved?.idempotencyKey) setIdempotencyKey(checkoutKey());
    setDraftReady(true);
  }, [checkoutDraft.draft, checkoutDraft.loaded, draftReady, params.coupon]);
  const saveDraft = checkoutDraft.save;
  useEffect(() => {
    if (!draftReady) return;
    saveDraft({
      paymentMethod,
      tipAmount,
      couponCode: appliedCouponCode,
      fulfillment,
      fulfillmentMode,
      changeFor,
      idempotencyKey: idempotencyKey || undefined,
    });
  }, [appliedCouponCode, changeFor, draftReady, fulfillment, fulfillmentMode, idempotencyKey, paymentMethod, saveDraft, tipAmount]);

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
    if (
      paymentMethod === "fiado" &&
      quote.data &&
      (!quote.data.fiado || quote.data.fiado.blockedReason)
    )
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

  // The server refuses a coupon without refusing the quote (couponError).
  const couponError = appliedCouponCode ? quote.data?.couponError : undefined;
  const couponAccepted = Boolean(appliedCouponCode && quote.data?.couponCode);
  const removeCoupon = () => {
    setAppliedCouponCode("");
    setCouponCode("");
  };
  const applyCoupon = () => {
    if (couponAccepted && normalizedCouponInput === appliedCouponCode) {
      removeCoupon();
      return;
    }
    if (normalizedCouponInput) setAppliedCouponCode(normalizedCouponInput);
  };
  const editCoupon = (text: string) => {
    setCouponCode(text);
    // Editing a code that was refused drops it, so "Aplicar" tries the new one.
    if (couponError) setAppliedCouponCode("");
  };

  const submit = () => {
    if (
      submittingRef.current ||
      createOrder.isPending ||
      createPix.isPending ||
      recovery?.state === "checking"
    )
      return;
    if (!online) {
      setSubmitNotice(OFFLINE_ORDER_NOTICE);
      return;
    }
    setSubmitNotice("");
    setRecovery(null);
    if (
      unavailableItems.length > 0 ||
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
    submittingRef.current = true;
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
  // A new account has no address yet: say what to do at the top, not an
  // error about "this address" (QA R3-34).
  const needsFirstAddress =
    effectiveFulfillmentMode === "delivery" &&
    addresses.isSuccess &&
    addresses.data.length === 0;
  const deliverySummary = deliverySummaryCopy({
    mode: effectiveFulfillmentMode,
    isFlash: quote.data?.isFlash,
    flashEtaMaxMinutes: quote.data?.flashEtaMaxMinutes,
  });
  const couponCanBeRemoved = Boolean(
    couponAccepted && normalizedCouponInput === appliedCouponCode,
  );
  const offlineOrderError = Boolean(createOrder.error && isNetworkError(createOrder.error));
  // The request left the phone: it may have reached the store, so the screen
  // checks before saying it was not sent (QA R3-47).
  // Without internet the check waits; say so instead of a "Conferindo..." with no end,
  // also after a reload (QA R4-02).
  const lostAnswerNotice =
    recovery?.state === "checking" && recovery.offline
      ? "Sem internet para conferir se o pedido chegou à loja. Não confirme de novo: quando a conexão voltar, a gente confere sozinho. Você também pode ver em Pedidos."
      : recovery?.reason === "lost"
        ? recovery.state === "checking"
          ? "A conexão caiu antes da resposta. Conferindo se o pedido chegou à loja..."
          : "O pedido não chegou à loja. Toque em Confirmar pedido de novo."
        : "";
  const offlineNotice =
    submitNotice || lostAnswerNotice || (offlineOrderError ? OFFLINE_ORDER_NOTICE : "");
  const checkingPlacedOrder = recovery?.state === "checking";
  // Why "Confirmar pedido" cannot be tapped, said right above it (QA R2-82, R2-01).
  const blockedReason = unavailableItems.length
    ? `Tire da sacola o que esgotou: ${unavailableItems.map((item) => item.name).join(", ")}.`
    : !online || quoteOffline
      ? "Sem conexão com a internet. Seu pedido ainda não foi enviado; confirme quando a conexão voltar."
      : needsFirstAddress
        ? "Cadastre um endereço de entrega para confirmar."
        : effectiveFulfillmentMode === "delivery" && !addressId
        ? "Escolha um endereço de entrega para confirmar."
        : quote.isError
          ? userFacingError(quote.error)
          : "";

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
        {needsFirstAddress ? (
          <>
            <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.ink, fontSize: 15, fontWeight: "800" }}>
              Cadastre um endereço de entrega para ver a taxa e fechar o pedido.
            </Text>
            <PrimaryButton
              title="Cadastrar endereço"
              onPress={() => router.push({ pathname: "/account/addresses", params: { from: "checkout" } })}
            />
          </>
        ) : null}
        {quote.isError && !quoteOffline && !needsFirstAddress ? (
          <>
            <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontSize: 14, fontWeight: "800" }}>
              {userFacingError(quote.error)}
            </Text>
            {unavailableItems.length ? null : (
              <OutlineButton title="Tentar de novo" onPress={() => void quote.refetch()} />
            )}
          </>
        ) : null}
        {quote.data ? (
          <>
            <Text style={s.muted}>Valores confirmados para este pedido.</Text>
            <View style={{ gap: 6, marginTop: 10 }}>
              {quote.data.items.map((item, index) => (
                <View key={`${item.productId}-${index}`} style={row}>
                  <Text style={[s.muted, { flex: 1 }]}>
                    {cartLineLabel({
                      quantity: item.quantity,
                      name: item.name,
                      saleUnit: items.find((line) => line.id === item.productId)?.saleUnit,
                    })}
                    {/* The item's choices, as in the bag and the store (QA R3-41). */}
                    {items[index]?.options?.length
                      ? ` (${items[index].options!.map((option) => option.name).join(", ")})`
                      : ""}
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
                <Text style={[s.muted, valueStyles.label]}>Subtotal</Text>
                <Text style={valueStyles.value}>{money(quote.data.subtotal)}</Text>
              </View>
              <View style={row}>
                <Text style={[s.muted, valueStyles.label]}>
                  {quote.data.fulfillmentMode === "pickup"
                    ? "Retirada"
                    : "Entrega"}
                </Text>
                <Text style={valueStyles.value}>{money(quote.data.deliveryFee)}</Text>
              </View>
              {Number(quote.data.tipAmount) > 0 ? (
                <View style={row}>
                  <Text style={[s.muted, valueStyles.label]}>Gorjeta</Text>
                  <Text style={valueStyles.value}>{money(quote.data.tipAmount)}</Text>
                </View>
              ) : null}
              {Number(quote.data.discount) > 0 ? (
                <View style={row}>
                  <Text style={[s.muted, valueStyles.label]}>
                    Desconto{" "}
                    {quote.data.couponCode ? `(${quote.data.couponCode})` : ""}
                  </Text>
                  <Text style={[valueStyles.value, { color: PEDIU.green, fontWeight: "900" }]}>
                    − {money(quote.data.discount)}
                  </Text>
                </View>
              ) : null}
              <View style={row}>
                <Text style={[valueStyles.label, { color: PEDIU.ink, fontWeight: "900" }]}>
                  Total confirmado
                </Text>
                <Text
                  style={[
                    valueStyles.value,
                    { color: PEDIU.coral, fontSize: 21, fontWeight: "900" },
                  ]}
                >
                  {money(quote.data.total)}
                </Text>
              </View>
              {items.some(cartLineByMeasure) ? <Text style={s.muted}>{CART_WEIGHT_NOTE}</Text> : null}
            </View>
          </>
        ) : (
          <>
            {/* The bag stays on screen while the values cannot be confirmed. */}
            <View style={{ gap: 6 }}>
              {items.map((item) => (
                <View key={cartLineKey(item)} style={row}>
                  <Text style={[s.muted, valueStyles.label]}>
                    {cartLineLabel(item)}
                  </Text>
                  <Text style={valueStyles.value}>
                    {money(Number(item.price) * item.quantity)}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={s.muted}>
              Total estimado: {money(estimatedTotal)}.
              {!quoteOffline && effectiveFulfillmentMode === "delivery" && !addressId
                ? " O valor final aparece quando o endereço estiver escolhido."
                : ""}
            </Text>
          </>
        )}
      </Card>
      {unavailableItems.length ? (
        <Card>
          <Text style={s.sectionTitle}>
            {unavailableItems.length === 1 ? "Um item esgotou" : "Alguns itens esgotaram"}
          </Text>
          <Text style={s.muted}>
            A loja parou de vender {unavailableItems.length === 1 ? "este item" : "estes itens"}. Tire da sacola para continuar o pedido.
          </Text>
          {unavailableItems.map((item) => (
            <View key={cartLineKey(item)} style={{ gap: 6 }}>
              <Text style={{ color: PEDIU.danger, fontWeight: "900" }}>
                {cartLineLabel(item)} · esgotado
              </Text>
              <OutlineButton
                title={`Tirar ${item.name} da sacola`}
                onPress={() => removeItem(cartLineKey(item))}
              />
            </View>
          ))}
        </Card>
      ) : null}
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
            // A refused code is not tried again until it is edited.
            disabled={
              couponCanBeRemoved
                ? false
                : !normalizedCouponInput ||
                  (Boolean(couponError) && normalizedCouponInput === appliedCouponCode)
            }
          />
        </View>
        {couponAccepted && quote.data ? (
          <Text style={{ color: PEDIU.green, fontSize: 13, fontWeight: "800" }}>
            Cupom {quote.data.couponCode} aplicado. Desconto de{" "}
            {money(quote.data.discount)} no total.
          </Text>
        ) : null}
        {couponError ? (
          <View style={{ gap: 4 }}>
            <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontSize: 14, fontWeight: "800" }}>
              {appliedCouponCode}: {couponError.replace(/\.?$/, ".")}
            </Text>
            <Text style={s.muted}>
              {/* The hint matches the reason: the code is right when the bag is short (QA R3-39). */}
              {quote.data?.couponErrorKind === "minimum"
                ? "Ponha mais itens na sacola e o cupom entra sozinho, ou siga sem cupom. O pedido não tem desconto enquanto isso."
                : quote.data?.couponErrorKind === "usage"
                  ? "Use outro cupom ou siga sem cupom. O pedido não tem desconto enquanto isso."
                  : "Confira o código e toque em Aplicar, ou siga sem cupom. O pedido não tem desconto enquanto isso."}
            </Text>
            <Pressable onPress={removeCoupon} style={checkoutStyles.textButton}>
              <Text style={{ color: PEDIU.coral, fontWeight: "900" }}>Seguir sem cupom</Text>
            </Pressable>
          </View>
        ) : null}
      </Card>
      <Card>
        <Text style={s.sectionTitle}>Como receber?</Text>
        {marketCart ? (
          // Neutral copy: a store listed as "mercado" may also sell snacks (R2-74).
          <Text style={s.muted}>
            Esta loja só faz entrega: ela separa o pedido e um entregador
            parceiro do Pediu leva até o seu endereço.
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
        <View accessibilityRole="radiogroup" accessibilityLabel="Como receber" style={{ flexDirection: "row", gap: 8 }}>
          {(marketCart
            ? (["delivery"] as const)
            : (["delivery", "pickup"] as const)
          ).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setFulfillmentMode(mode)}
              accessibilityRole="radio"
              accessibilityState={{ checked: fulfillmentMode === mode }}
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
            <Text style={s.muted}>
              Você pode cancelar até a loja começar a preparar.
            </Text>
            {showPolicy
              ? cancellationPolicyCopy.map((policy) => (
                  <View key={policy.title} style={checkoutStyles.policyRow}>
                    <View style={[checkoutStyles.policyDot, { backgroundColor: PEDIU.coral }]} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={checkoutStyles.policyTitle}>{policy.title}</Text>
                      <Text style={s.muted}>{policy.detail}</Text>
                    </View>
                  </View>
                ))
              : null}
            <Pressable
              onPress={() => setShowPolicy((open) => !open)}
              accessibilityState={{ expanded: showPolicy }}
              style={checkoutStyles.textButton}
            >
              <Text style={{ color: PEDIU.coral, fontWeight: "900" }}>
                {showPolicy ? "Ver menos" : "Ver as regras de cancelamento"}
              </Text>
            </Pressable>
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
          <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de entrega" style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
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
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled }}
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
          {/* 48 dp tall and at least 76 wide: with large text the buttons wrap
              to a second line instead of breaking "R$ 2,00" in two (R2-29). */}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Gorjeta para a entrega"
            style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}
          >
            {TIP_OPTIONS.map((value) => (
              <Pressable
                key={value}
                onPress={() => setTipAmount(value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: tipAmount === value }}
                accessibilityLabel={value ? `Gorjeta de ${money(value)}` : "Sem gorjeta"}
                style={{
                  flexGrow: 1,
                  // Two by two on a phone (no lone chip on the second line), one row when wide.
                  flexBasis: 120,
                  minWidth: 76,
                  minHeight: 48,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: tipAmount === value ? PEDIU.coral : PEDIU.line,
                  backgroundColor:
                    tipAmount === value ? PEDIU.coralSoft : PEDIU.card,
                  borderRadius: 12,
                  paddingHorizontal: 6,
                }}
              >
                {/* "Sem gorjeta" reads clearer than "R$ 0" next to "R$ 2,00" (QA R3-79). */}
                <Text
                  numberOfLines={2}
                  style={{
                    color: tipAmount === value ? PEDIU.coral : PEDIU.muted,
                    fontWeight: "900",
                    textAlign: "center",
                  }}
                >
                  {value ? money(value) : "Sem gorjeta"}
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
            <View accessibilityRole="radiogroup" accessibilityLabel="Endereço de entrega" style={{ gap: 8 }}>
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
                    accessibilityRole="radio"
                    accessibilityState={{ checked: addressId === saved.id }}
                    accessibilityLabel={`${saved.label}${saved.isDefault ? ", padrão" : ""}. ${label}`}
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
          {/* Plain text, not a read-only field: it is not a stop for the keyboard, and when the
              list above is there the checked option already says it, so it is read once (QA R3-71). */}
          <View
            style={{ gap: 7 }}
            aria-hidden={addresses.data?.length ? true : undefined}
            accessibilityElementsHidden={Boolean(addresses.data?.length)}
            importantForAccessibility={addresses.data?.length ? "no-hide-descendants" : "auto"}
          >
            <Text style={s.label}>ENDEREÇO ESCOLHIDO</Text>
            <Text style={address ? { color: PEDIU.ink, fontSize: 15, lineHeight: 21 } : s.muted}>
              {address || "Escolha um endereço salvo com ponto no mapa"}
            </Text>
          </View>
          {/* Secondary once there is an address: "Confirmar pedido" stays the main action. */}
          {addresses.data?.length ? (
            <OutlineButton
              title="Adicionar ou corrigir endereço"
              onPress={() => router.push({ pathname: "/account/addresses", params: { from: "checkout" } })}
            />
          ) : (
            <PrimaryButton
              title="Cadastrar endereço"
              onPress={() => router.push({ pathname: "/account/addresses", params: { from: "checkout" } })}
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
        <View accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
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
              ...(quote.data?.fiado && !quote.data.fiado.blockedReason
                ? ([["fiado", "Fiado da loja"]] as const)
                : []),
            ] as const
          ).map(([method, label]) => (
            <Pressable
              key={method}
              onPress={() => setPaymentMethod(method)}
              accessibilityRole="radio"
              accessibilityState={{ checked: paymentMethod === method }}
              style={{
                // Same basis for every option: the two in a row always match (QA R2-79).
                flexBasis: "46%",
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
        {paymentMethod === "fiado" && quote.data?.fiado ? (
          <Text style={s.muted}>
            Vai para a sua conta na loja e vence em{" "}
            {fiadoShortDate(quote.data.fiado.dueDateForToday)}. Disponível:{" "}
            {fiadoMoney(quote.data.fiado.available)}.
          </Text>
        ) : null}
        {quote.data?.fiado?.blockedReason ? (
          <Text style={s.muted}>{quote.data.fiado.blockedReason}</Text>
        ) : null}
        {quote.data?.feeMode === "distance" ? (
          <Text style={s.muted}>
            A taxa usa o valor fixo da loja mais a distância até o endereço
            {quote.data.distanceKm ? ` (${quote.data.distanceKm.replace(".", ",")} km)` : ""}.
          </Text>
        ) : null}
        {paymentMethod === "cash" ? (
          <Field
            label="PRECISA DE TROCO? PARA QUANTO?"
            value={changeFor}
            onChangeText={setChangeFor}
            hint="Deixe em branco se não precisar de troco."
            placeholder="Ex.: 50,00"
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
        {couponError ? (
          <Text style={{ color: PEDIU.ink, fontSize: 14, fontWeight: "700" }}>
            O cupom {appliedCouponCode} não foi aceito. Se confirmar agora, o pedido sai sem desconto.
          </Text>
        ) : null}
        {offlineNotice ? (
          <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontSize: 14, fontWeight: "800" }}>
            {offlineNotice}
          </Text>
        ) : createOrder.error ? (
          <Text style={{ color: PEDIU.danger, fontSize: 14, fontWeight: "700" }}>
            {friendlyUserMessage(createOrder.error.message)}
          </Text>
        ) : null}
        {blockedReason && !offlineNotice ? (
          <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontSize: 14, fontWeight: "700" }}>
            {blockedReason}
          </Text>
        ) : null}
        {createPix.error ? (
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            Não foi possível gerar o PIX. O pedido já foi salvo; tente confirmar novamente.
          </Text>
        ) : null}
        <PrimaryButton
          title={
            checkingPlacedOrder
              ? "Conferindo pedido..."
              : createOrder.isPending
              ? "Criando pedido..."
              : createPix.isPending
                ? "Gerando PIX..."
                : "Confirmar pedido"
          }
          onPress={submit}
          disabled={
            checkingPlacedOrder ||
            createOrder.isPending ||
            createPix.isPending ||
            quote.isFetching ||
            !quote.data ||
            unavailableItems.length > 0 ||
            (effectiveFulfillmentMode === "delivery" && !addressId)
          }
        />
      </Card>
    </Page>
  );
}

const row = {
  flexDirection: "row" as const,
  justifyContent: "space-between" as const,
  alignItems: "flex-start" as const,
  gap: 12,
};
// Prices never wrap: the label next to them takes the remaining width.
const valueStyles = themedStyleSheet(() => ({
  value: { color: PEDIU.ink, fontWeight: "800" as const, flexShrink: 0, textAlign: "right" as const },
  label: { flexShrink: 1 },
}));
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
  // 48dp target for the text-only actions.
  textButton: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
}));
