import { MaterialIcons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState, Image, Linking, Text, View } from "react-native";
import { onlineManager } from "@tanstack/react-query";
import { Pressable } from "@/components/pressable";
import { Page, Card, OutlineButton, PrimaryButton, PEDIU, s } from "@/components/pediu-page";
import { OrdersOfflineNotice, useOrdersOffline } from "@/components/orders-offline-notice";
import { useAppPreferences } from "@/lib/app-preferences";
import { confirmAction, showMessage } from "@/lib/confirm";
import {
  brl,
  CANCEL_ORDER_OFFLINE,
  cancelOrderConfirmation,
  customerCourierLine,
  customerOrderStatusLabel,
  orderDiscountLine,
  paymentMethodName,
  orderStatusCopy,
  paymentStatusLabel,
  trackRefreshMs,
} from "@/lib/order-copy";
import { trpc } from "@/lib/trpc";
import { friendlyUserMessage } from "@/lib/user-message";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

const states = [
  "Pendente",
  "Aceito",
  "Preparando",
  "Pronto",
  "A caminho",
  "Entregue",
] as const;

export default function TrackOrderPage() {
  const params = useLocalSearchParams<{
    orderId?: string;
    paymentId?: string;
    pixUrl?: string;
  }>();
  const { theme } = useAppPreferences();
  const orderId = Number(params.orderId);
  const pixUrl = typeof params.pixUrl === "string" ? params.pixUrl : "";
  const query = trpc.pediu.orders.get.useQuery(
    { orderId },
    {
      enabled: Number.isInteger(orderId) && orderId > 0,
      // Polling pauses while the app is in the background (react-query default).
      refetchInterval: (current) => trackRefreshMs(current.state.data?.status),
      refetchOnWindowFocus: true,
    },
  );
  const refetchOrder = query.refetch;
  // Coming back to this screen or to the app shows the latest status at once.
  useFocusEffect(
    useCallback(() => {
      void refetchOrder();
    }, [refetchOrder]),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refetchOrder();
    });
    return () => subscription.remove();
  }, [refetchOrder]);
  // Offline the cancel fails at once instead of running later by itself (QA R2-84).
  const cancelOrder = trpc.pediu.orders.status.useMutation({
    networkMode: "always",
    onSuccess: () => void query.refetch(),
  });
  // Shows that the status may be old while the connection is gone (QA R2-85).
  const offline = useOrdersOffline(query);
  // From the confirmation screen, or the order's own payment (from the list).
  const paymentId = Number(params.paymentId) || Number(query.data?.paymentId) || 0;
  const paymentQuery = trpc.pediu.payments.get.useQuery(
    { paymentId },
    {
      enabled: Number.isInteger(paymentId) && paymentId > 0,
      refetchInterval: (current) =>
        !current.state.data || current.state.data.status === "pending" ? 5000 : false,
    },
  );

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return (
      <Page title="Acompanhar pedido" eyebrow="PEDIDO">
        <Card>
          <Text style={s.sectionTitle}>Pedido inválido</Text>
          <Text style={s.muted}>
            Abra o acompanhamento a partir de um pedido válido.
          </Text>
        </Card>
      </Page>
    );
  }

  if (query.isLoading) {
    return (
      <Page title="Acompanhar pedido" eyebrow={`PEDIDO #${orderId}`}>
        <Card>
          <Text style={s.sectionTitle}>Carregando pedido...</Text>
          <Text style={s.muted}>Buscando o status mais recente.</Text>
        </Card>
      </Page>
    );
  }

  // A failed refresh keeps the last status on screen (with the offline notice).
  if (!query.data) {
    return (
      <Page title="Acompanhar pedido" eyebrow={`PEDIDO #${orderId}`}>
        <Card>
          <Text style={s.sectionTitle}>Não foi possível carregar</Text>
          <Text style={s.muted}>
            Este pedido não existe ou não está disponível para sua conta.
          </Text>
        </Card>
      </Page>
    );
  }

  const active =
    query.data.status === "Cancelado"
      ? -1
      : states.indexOf(query.data.status as (typeof states)[number]);
  const paymentLink = paymentQuery.data?.pixTicketUrl || pixUrl;
  const currentCopy = orderStatusCopy(query.data.status);
  // A PIX order waits for the payment: "Aguardando PIX", not "Pedido recebido" (QA R2-56).
  const pixPending =
    query.data.status === "Pendente" &&
    ((paymentQuery.data?.method === "pix" && paymentQuery.data.status === "pending") ||
      (query.data.paymentMethod === "pix" && query.data.paymentStatus === "pending"));
  const order = query.data;
  const itemsSubtotal = (order.lines ?? []).reduce(
    (sum, line) => sum + Number(line.unitPrice ?? 0) * line.quantity,
    0,
  );
  const discountLine = orderDiscountLine(order);
  const cancel = () => {
    if (!onlineManager.isOnline()) {
      showMessage({ title: "Sem conexão", message: CANCEL_ORDER_OFFLINE });
      return;
    }
    void confirmAction(
      cancelOrderConfirmation({ id: order.id, storeName: order.storeName }),
    ).then((confirmed) => {
      if (confirmed) cancelOrder.mutate({ orderId: order.id, status: "Cancelado" });
    });
  };
  // The order stays "Pronto" until pickup; this says where the courier is meanwhile.
  const courierLine =
    query.data.status === "Pronto" ? customerCourierLine(query.data.courierStage) : null;
  return (
    <Page title="Acompanhar pedido" eyebrow={`PEDIDO #${query.data.id}`}>
      <OrdersOfflineNotice
        query={query}
        message="O status abaixo pode estar desatualizado. Ele se atualiza sozinho quando a conexão voltar."
      />
      <Card>
        <Text style={{ color: PEDIU.muted, fontWeight: "800", letterSpacing: 0.6 }}>
          {offline ? "ÚLTIMA ATUALIZAÇÃO" : "AGORA"}
        </Text>
        {/* Polite live region: a screen reader says the new status when it changes (QA R3-71). */}
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontSize: 32, fontWeight: "900", color: PEDIU.ink, marginTop: 4 }}
        >
          {query.data.status === "Cancelado"
            ? "Pedido cancelado"
            : customerOrderStatusLabel(query.data.status, pixPending)}
        </Text>
        {pixPending ? (
          <Text style={s.muted}>
            A loja só recebe o pedido depois que o PIX for aprovado.
          </Text>
        ) : (
          <Text style={s.muted}>{currentCopy.detail}</Text>
        )}
        {courierLine ? (
          <View
            accessibilityLiveRegion="polite"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginTop: 8,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 10,
              backgroundColor: theme.primarySoft,
            }}
          >
            <MaterialIcons name="two-wheeler" size={20} color={theme.primary} />
            <Text style={{ flex: 1, color: theme.ink, fontWeight: "800", fontSize: 15 }}>
              {courierLine}
            </Text>
          </View>
        ) : null}
        {query.data.status !== "Cancelado" ? (
          <View style={{ gap: 8, marginTop: 8 }}>
            {states.map((step, index) => {
              const done = active >= index;
              const current = active === index;
              return (
                <View key={step} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <MaterialIcons
                  name={current ? "radio-button-checked" : done ? "check-circle" : "radio-button-unchecked"}
                  size={18}
                  color={done ? PEDIU.coral : PEDIU.muted}
                />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: current ? "800" : "600", color: done ? PEDIU.ink : PEDIU.muted }}>
                      {step === "Pendente"
                        ? customerOrderStatusLabel(step, pixPending)
                        : orderStatusCopy(step).label}
                    </Text>
                    {done && step === "Pendente" && query.data.createdAt ? (
                      <Text style={{ color: PEDIU.muted, fontSize: 12 }}>
                        {new Date(query.data.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </Text>
                    ) : null}
                    {current && step !== "Pendente" && query.data.updatedAt ? (
                      <Text style={{ color: PEDIU.muted, fontSize: 12 }}>
                        {new Date(query.data.updatedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </Card>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: PEDIU.coralSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialIcons
              name={
                query.data.status === "Entregue"
                  ? "check-circle"
                  : query.data.status === "Cancelado"
                    ? "cancel"
                    : "delivery-dining"
              }
              size={22}
              color={
                query.data.status === "Cancelado" ? PEDIU.muted : PEDIU.coral
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.sectionTitle}>Pedido #{query.data.id}</Text>
            {order.storeName ? <Text style={s.muted}>{order.storeName}</Text> : null}
          </View>
        </View>
        {query.data.lines?.map((line) => (
          <Text key={`${line.productId}-${line.note ?? ""}`} style={s.muted}>
            {line.quantity}× {line.name}
            {line.note ? ` · ${line.note}` : ""}
            {line.unitPrice != null ? ` · ${brl(line.unitPrice)}` : ""}
          </Text>
        ))}
        {/* What was charged, line by line, coupon included (QA R2-65). */}
        <View style={trackRows.box}>
          {itemsSubtotal > 0 ? (
            <View style={trackRows.row}>
              <Text style={[s.muted, trackRows.label]}>Itens</Text>
              <Text style={trackRows.value}>{brl(itemsSubtotal)}</Text>
            </View>
          ) : null}
          {order.fulfillmentMode !== "pickup" && order.deliveryFeeSnapshot != null ? (
            <View style={trackRows.row}>
              <Text style={[s.muted, trackRows.label]}>Entrega</Text>
              <Text style={trackRows.value}>{brl(order.deliveryFeeSnapshot)}</Text>
            </View>
          ) : null}
          {Number(order.tipAmount ?? 0) > 0 ? (
            <View style={trackRows.row}>
              <Text style={[s.muted, trackRows.label]}>Gorjeta</Text>
              <Text style={trackRows.value}>{brl(order.tipAmount)}</Text>
            </View>
          ) : null}
          {discountLine ? (
            <View style={trackRows.row}>
              <Text style={[s.muted, trackRows.label]}>{discountLine.split(": ")[0]}</Text>
              <Text style={[trackRows.value, { color: PEDIU.green }]}>
                − {brl(order.discount)}
              </Text>
            </View>
          ) : null}
          <View style={trackRows.row}>
            <Text style={[trackRows.label, { color: PEDIU.ink, fontWeight: "900" }]}>Total</Text>
            <Text style={[trackRows.value, { color: PEDIU.ink, fontWeight: "900" }]}>
              {brl(order.total)}
            </Text>
          </View>
        </View>
        {query.data.paymentLabel ? (
          <Text style={s.muted}>Forma de pagamento: {query.data.paymentLabel}</Text>
        ) : null}
        {query.data.deliveryAddress ? (
          <Text style={s.muted}>Entrega: {query.data.deliveryAddress}</Text>
        ) : null}
        {paymentQuery.data ? (
          <View
            style={{
              backgroundColor:
                paymentQuery.data.status === "paid" ? "#EAF9F1" : PEDIU.peach,
              borderRadius: 15,
              padding: 13,
              gap: 5,
            }}
          >
            <Text style={s.sectionTitle}>
              Pagamento: {paymentStatusLabel(paymentQuery.data.status)}
            </Text>
            <Text style={s.muted}>
              Método: {paymentMethodName(paymentQuery.data.method)}
            </Text>
            {paymentQuery.data.method === "pix" &&
            paymentQuery.data.status === "pending" &&
            paymentQuery.data.pixQrCodeBase64 ? (
              <Image
                accessibilityLabel="QR Code Pix do pedido"
                source={{
                  uri: `data:image/png;base64,${paymentQuery.data.pixQrCodeBase64}`,
                }}
                resizeMode="contain"
                style={{ width: 200, height: 200, alignSelf: "center" }}
              />
            ) : null}
            {paymentQuery.data.method === "pix" &&
            paymentQuery.data.status === "pending" &&
            paymentQuery.data.pixQrCode ? (
              <Text selectable style={s.muted}>
                PIX copia e cola: {paymentQuery.data.pixQrCode}
              </Text>
            ) : null}
            {paymentQuery.data.method === "pix" &&
            paymentQuery.data.status === "pending" &&
            paymentLink ? (
              <Pressable
                onPress={() => void Linking.openURL(paymentLink)}
                style={{
                  marginTop: 5,
                  backgroundColor: PEDIU.coral,
                  minHeight: 48,
                  borderRadius: 13,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: PEDIU.white,
                    fontWeight: "900",
                    fontSize: 12,
                  }}
                >
                  Abrir pagamento PIX
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {query.data.status === "Cancelado" ? (
          <Text style={s.muted}>
            {query.data.cancelReason || "Este pedido foi cancelado."}
          </Text>
        ) : null}
        {query.data.deliveryCode &&
        query.data.status !== "Cancelado" &&
        query.data.status !== "Entregue" ? (
          <Text style={{ color: PEDIU.ink, fontSize: 22, fontWeight: "900" }}>
            Código para o motoboy: {query.data.deliveryCode}
          </Text>
        ) : null}
        {query.data.status === "Pendente" || query.data.status === "Aceito" ? (
          <OutlineButton
            title={cancelOrder.isPending ? "Cancelando..." : "Cancelar pedido"}
            disabled={cancelOrder.isPending}
            onPress={cancel}
          />
        ) : null}
        {cancelOrder.error ? (
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            {friendlyUserMessage(cancelOrder.error.message)}
          </Text>
        ) : null}
        {query.data.status === "Entregue" && query.data.reviewRating ? (
          // Already rated: said, not offered again (QA R3-63).
          <Text style={{ color: PEDIU.ink, fontWeight: "800" }}>
            Avaliado {"★".repeat(Math.max(1, Math.min(5, query.data.reviewRating)))}. Obrigado!
          </Text>
        ) : query.data.status === "Entregue" ? (
          <PrimaryButton
            title="Avaliar pedido"
            onPress={() =>
              router.push({
                pathname: "/feedback/[orderId]",
                params: { orderId: String(query.data.id) },
              })
            }
          />
        ) : null}
        {query.data.status !== "Cancelado" && query.data.status !== "Entregue" ? (
          <OutlineButton
            title="Acompanhar entrega"
            onPress={() =>
              router.push({
                pathname: "/order/[orderId]/tracking-map",
                params: { orderId: String(query.data.id) },
              })
            }
          />
        ) : null}
      </Card>
    </Page>
  );
}

const trackRows = themedStyleSheet(() => ({
  box: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: PEDIU.line,
    paddingTop: 10,
    marginTop: 4,
  },
  row: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    alignItems: "flex-start" as const,
    gap: 12,
  },
  label: { flexShrink: 1 },
  value: { color: PEDIU.ink, fontWeight: "800" as const, flexShrink: 0, textAlign: "right" as const },
}));
