import { MaterialIcons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState, Image, Linking, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { Page, Card, OutlineButton, PrimaryButton, PEDIU, s } from "@/components/pediu-page";
import { useAppPreferences } from "@/lib/app-preferences";
import { confirmAction } from "@/lib/confirm";
import {
  CANCEL_ORDER_CONFIRMATION,
  customerCourierLine,
  orderStatusCopy,
  paymentStatusLabel,
  trackRefreshMs,
} from "@/lib/order-copy";
import { trpc } from "@/lib/trpc";
import { friendlyUserMessage } from "@/lib/user-message";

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
  const paymentId = Number(params.paymentId);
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
  const cancelOrder = trpc.pediu.orders.status.useMutation({
    onSuccess: () => void query.refetch(),
  });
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

  if (query.isError || !query.data) {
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
  // The order stays "Pronto" until pickup; this says where the courier is meanwhile.
  const courierLine =
    query.data.status === "Pronto" ? customerCourierLine(query.data.courierStage) : null;
  return (
    <Page title="Acompanhar pedido" eyebrow={`PEDIDO #${query.data.id}`}>
      <Card>
        <Text style={{ color: PEDIU.muted, fontWeight: "800", letterSpacing: 0.6 }}>AGORA</Text>
        <Text style={{ fontSize: 32, fontWeight: "900", color: PEDIU.ink, marginTop: 4 }}>
          {query.data.status === "Cancelado" ? "Pedido cancelado" : currentCopy.label}
        </Text>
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
                      {orderStatusCopy(step).label}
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
          </View>
        </View>
        <Text style={[s.muted, { marginTop: 2 }]}>
          Total: R$ {Number(query.data.total).toFixed(2).replace(".", ",")}
        </Text>
        {query.data.lines?.map((line) => (
          <Text key={`${line.productId}-${line.note ?? ""}`} style={s.muted}>
            {line.quantity}× {line.name}
            {line.note ? ` · ${line.note}` : ""}
            {line.unitPrice != null ? ` · R$ ${Number(line.unitPrice).toFixed(2).replace(".", ",")}` : ""}
          </Text>
        ))}
        {query.data.paymentLabel ? (
          <Text style={s.muted}>Pagamento: {query.data.paymentLabel}</Text>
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
              Método:{" "}
              {paymentQuery.data.method === "pix"
                ? "PIX"
                : paymentQuery.data.method === "card"
                  ? "Cartão"
                  : "Dinheiro"}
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
                  minHeight: 44,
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
            onPress={() => {
              const orderId = query.data.id;
              void confirmAction(CANCEL_ORDER_CONFIRMATION).then((confirmed) => {
                if (confirmed) cancelOrder.mutate({ orderId, status: "Cancelado" });
              });
            }}
          />
        ) : null}
        {cancelOrder.error ? (
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            {friendlyUserMessage(cancelOrder.error.message)}
          </Text>
        ) : null}
        {query.data.status === "Entregue" ? (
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
