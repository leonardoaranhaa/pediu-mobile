import { useMemo, useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { Text, View } from "react-native";
import { EmptyState } from "@/components/pediu/empty-state";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { s, PEDIU } from "@/components/pediu-page";
import { SellerDock } from "@/components/seller-dock";
import {
  OpsBadge,
  OpsButton,
  OpsCard,
  OpsHeader,
  OpsOrderLines,
  OpsSectionTitle,
  OpsShell,
} from "@/components/pediu-ops-ui";

function offerKey(orderId: number, courierUserId: number) {
  const hour = new Date().toISOString().slice(0, 13);
  return `offer-${orderId}-${courierUserId}-${hour}`;
}

function money(value: unknown) {
  return `R$ ${Number(value ?? 0)
    .toFixed(2)
    .replace(".", ",")}`;
}

export default function SellerDeliveryPage() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ orderId?: string }>();
  const requestedOrderId = Number(params.orderId);
  const queueQuery = trpc.pediu.experience.delivery.queue.useQuery(undefined, {
    enabled: Boolean(user),
    refetchInterval: 10_000,
  });
  const couriers = trpc.pediu.stores.couriers.useQuery(undefined, {
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });
  const activeOrders = useMemo(
    () =>
      (queueQuery.data?.queue ?? []).filter(
        (order) => order.fulfillmentMode !== "pickup",
      ),
    [queueQuery.data?.queue],
  );
  const [selectedOrderId, setSelectedOrderId] = useState<number>(
    Number.isInteger(requestedOrderId) && requestedOrderId > 0
      ? requestedOrderId
      : 0,
  );
  const selectedOrder =
    activeOrders.find((order) => order.id === selectedOrderId) ??
    activeOrders[0];
  const orderId = selectedOrder?.id ?? 0;
  const isMarket = selectedOrder?.storeKind === "market";
  const current = trpc.pediu.experience.delivery.current.useQuery(
    { orderId },
    { enabled: orderId > 0, refetchInterval: 8_000 },
  );
  const offer = trpc.pediu.experience.delivery.offer.useMutation({
    onSuccess: () => {
      void current.refetch();
      void queueQuery.refetch();
    },
  });
  const broadcast = trpc.pediu.experience.delivery.broadcast.useMutation({
    onSuccess: () => {
      void current.refetch();
      void queueQuery.refetch();
    },
  });
  // The call's real state from the server: "Oferta enviada" stayed on screen
  // after every offer expired, with no word that nobody took it (QA R3-14).
  const liveAssignment =
    current.data?.assignment && current.data.assignment.status !== "cancelled"
      ? current.data.assignment
      : null;
  const justCalled =
    offer.data?.status === "pending" || (broadcast.data?.courierUserIds.length ?? 0) > 0;
  const offerState = current.data?.offerState;
  const callLive = !liveAssignment && (offerState === "live" || (offerState === undefined && justCalled));
  const callLapsed = !liveAssignment && offerState === "lapsed" && selectedOrder?.status === "Pronto";
  const available = (couriers.data ?? []).filter(
    (courier) =>
      courier.linkStatus === "active" &&
      courier.profileStatus === "approved" &&
      courier.availability === "available",
  );

  const callCourier = (courierUserId: number) => {
    if (!orderId || selectedOrder?.status !== "Pronto") return;
    offer.mutate({
      orderId,
      courierUserId,
      idempotencyKey: offerKey(orderId, courierUserId),
      expiresInMinutes: 10,
    });
  };

  return (
    <OpsShell
      dock={<SellerDock active="orders" />}
    >
      <OpsHeader
        eyebrow="LOGÍSTICA"
        title="Entregas"
        subtitle={
          isMarket
            ? "Coleta do mercado e entrega ao endereço do cliente"
            : "Entregas e chamada do motoboy"
        }
        status={
          queueQuery.data?.flashCount
            ? `${queueQuery.data.flashCount} Flash`
            : "Entrega comum"
        }
        statusTone={queueQuery.data?.flashCount ? "accent" : "neutral"}
        statusIcon="two-wheeler"
      />
      <OpsSectionTitle title="Na fila" count={activeOrders.length} />
      <OpsCard>
        {queueQuery.isLoading ? (
          <Text style={s.muted}>Carregando pedidos...</Text>
        ) : null}
        {!queueQuery.isLoading && !activeOrders.length ? (
          <EmptyState
            icon="two-wheeler"
            title="Fila vazia no momento"
            body="Quando um pedido de entrega estiver Pronto ou A caminho, ele aparece aqui com prioridade Flash."
          />
        ) : null}
        {activeOrders.map((order) => (
          <OpsButton
            key={order.id}
            title={`#${order.id}${order.isFlash ? " · FLASH" : ""} · ${order.status} · ${money(order.total)}`}
            variant={order.id === orderId ? "accent" : "ghost"}
            onPress={() => setSelectedOrderId(order.id)}
          />
        ))}
      </OpsCard>

      {selectedOrder ? (
        <>
          <OpsCard
            style={
              selectedOrder.isFlash
                ? { borderColor: PEDIU.coral, borderWidth: 1.5 }
                : undefined
            }
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <Text
                style={{
                  color: PEDIU.ink,
                  fontFamily: "Fredoka",
                  fontSize: 23,
                  fontWeight: "900",
                }}
              >
                Pedido #{selectedOrder.id}
              </Text>
              {selectedOrder.isFlash ? (
                <OpsBadge tone="primary">FLASH</OpsBadge>
              ) : (
                <OpsBadge tone="muted">COMUM</OpsBadge>
              )}
              {isMarket ? (
                <OpsBadge tone="success">MERCADO · COLETA</OpsBadge>
              ) : null}
            </View>
            <OpsOrderLines
              lines={[
                `${selectedOrder.status} · ${money(selectedOrder.total)}`,
                selectedOrder.isFlash
                  ? `Previsão sugerida: ${selectedOrder.suggestedEtaMinutes ?? queueQuery.data?.flashEtaMaxMinutes ?? 20} min`
                  : "Entrega da sua loja",
                selectedOrder.deliveryAddress ??
                  "Endereço informado no pedido",
              ]}
            />
            <Text style={s.muted}>
              O pedido continua em “Pronto” até o motoboy confirmar a
              retirada. Só então ele fica “A caminho”.
            </Text>
            {current.data?.assignment ? (
              <Text style={s.muted}>
                Motoboy: {current.data.assignment.courierName}
                {current.data.assignment.status === "assigned"
                  ? " · a caminho da loja"
                  : current.data.assignment.status === "arrived"
                    ? " · chegou na loja"
                    : current.data.assignment.status === "in_transit"
                      ? " · saiu para entrega"
                      : ""}
                {current.data.latestLocation
                  ? ` · última posição ${new Date(current.data.latestLocation.capturedAt).toLocaleString("pt-BR")}`
                  : " · ainda sem posição"}
              </Text>
            ) : null}
            {selectedOrder.status !== "Pronto" ? (
              <Text style={s.muted}>
                A oferta só vale enquanto o pedido está pronto.
              </Text>
            ) : null}
            {offer.error ? (
              <Text style={{ color: PEDIU.coral, fontFamily: "Nunito" }}>
                {offer.error.message}
              </Text>
            ) : null}
            {broadcast.error ? (
              <Text style={{ color: PEDIU.coral, fontFamily: "Nunito" }}>
                {broadcast.error.message}
              </Text>
            ) : null}
            {callLive ? (
              <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.green, fontFamily: "Nunito" }}>
                Oferta enviada. Os motoboys perto da loja veem a corrida na central.
              </Text>
            ) : null}
            {callLapsed ? (
              <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontFamily: "Nunito", fontWeight: "800" }}>
                A oferta expirou e nenhum motoboy aceitou. Chame de novo.
              </Text>
            ) : null}
            <OpsButton
              title={
                broadcast.isPending
                  ? "Chamando..."
                  : callLapsed
                    ? "Chamar motoboys de novo"
                    : "Chamar motoboys por perto"
              }
              onPress={() => broadcast.mutate({ orderId })}
              disabled={
                broadcast.isPending ||
                selectedOrder.status !== "Pronto" ||
                Boolean(current.data?.assignment)
              }
            />
            <Text style={s.muted}>
              A chamada vai para motoboys aprovados que estão online perto da loja.
              O motoboy vê a oferta no aplicativo. Você não precisa digitar um número.
            </Text>
            {broadcast.data && broadcast.data.courierUserIds.length === 0 ? (
              <Text style={s.muted}>
                Nenhum motoboy online perto da loja agora. Peça para ele ficar online com a localização ligada.
              </Text>
            ) : null}
            {available.map((courier) => (
              <OpsButton
                key={courier.courierUserId}
                title={
                  offer.isPending
                    ? "Enviando..."
                    : `Chamar ${courier.name ?? "motoboy"} da equipe`
                }
                onPress={() => callCourier(courier.courierUserId)}
                disabled={
                  offer.isPending || selectedOrder.status !== "Pronto"
                }
              />
            ))}
            <OpsButton
              title="Atualizar equipe e pedidos"
              variant="outline"
              onPress={() => {
                void couriers.refetch();
                void queueQuery.refetch();
                void current.refetch();
              }}
            />
          </OpsCard>
          {selectedOrder.status === "A caminho" ? (
            <OpsCard>
              <OpsSectionTitle title="Em rota" />
              <Text style={s.muted}>
                O motoboy conclui esta entrega na central dele. A gorjeta, se
                houver, liquida quando a entrega fecha.
              </Text>
            </OpsCard>
          ) : null}
        </>
      ) : null}
      <OpsButton
        title="Voltar para a cozinha"
        variant="ghost"
        onPress={() => router.push("/seller")}
      />
    </OpsShell>
  );
}
