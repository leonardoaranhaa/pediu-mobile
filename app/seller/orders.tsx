import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Text, View } from "react-native";
import { StoreReviewBanner } from "@/components/store-review-banner";
import { CourierProgressLine } from "@/components/courier-progress-line";
import { useAuth } from "@/hooks/use-auth";
import { useStoreOrderStatus } from "@/hooks/use-store-order-status";
import { trpc } from "@/lib/trpc";
import { useAppPreferences } from "@/lib/app-preferences";
import {
  courierDisplayName,
  courierIsAssigned,
  orderLinePrice,
  orderMoneyLines,
  STORE_SEARCHING_HINT,
  storeCourierLine,
} from "@/lib/order-copy";
import { userFacingError } from "@/lib/user-message";
import { EmptyState } from "@/components/pediu/empty-state";
import { s, PEDIU } from "@/components/pediu-page";
import { SellerDock } from "@/components/seller-dock";
import { useNewOrderChime } from "@/lib/new-order-chime";
import { RefuseOrderSheet } from "@/components/refuse-order-sheet";
import { OrdersOfflineNotice } from "@/components/orders-offline-notice";
import {
  OpsBadge,
  OpsButton,
  OpsCard,
  OpsOrderLines,
  OpsSectionTitle,
  OpsShell,
} from "@/components/pediu-ops-ui";

const nextStatus: Record<string, "Aceito" | "Preparando" | "Pronto" | "Entregue" | undefined> = {
  Pendente: "Aceito",
  Aceito: "Preparando",
  Preparando: "Pronto",
};

const actionLabel: Record<string, string> = {
  Pendente: "Aceitar",
  Aceito: "Iniciar preparo",
  Preparando: "Marcar como pronto",
  Pronto: "Liberar retirada",
};

function AcceptCountdown({ createdAt }: { createdAt: Date | string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = new Date(createdAt).getTime() + 5 * 60 * 1000 - now;
  const label =
    left <= 0
      ? "O prazo de aceite acabou"
      : `Aceite em ${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
  return <Text style={{ color: PEDIU.coral, fontWeight: "900" }}>{label}</Text>;
}

function money(value: unknown) {
  return `R$ ${Number(value ?? 0)
    .toFixed(2)
    .replace(".", ",")}`;
}

export default function SellerOrdersPage() {
  const { user } = useAuth();
  const { theme } = useAppPreferences();
  const q = trpc.pediu.orders.storeMine.useQuery(undefined, {
    enabled: Boolean(user),
    refetchInterval: 10_000,
  });
  const store = trpc.pediu.stores.mine.useQuery(undefined, {
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const isMarket = store.data?.kind === "market";
  // Offline it says so and nothing runs later by itself (QA R3-10).
  // Errors show on the order cards below, so no extra pop-up here.
  const updateStatus = useStoreOrderStatus({ onChanged: () => void q.refetch(), onError: () => {} });
  const [refusing, setRefusing] = useState<{ id: number; customerName?: string | null } | null>(null);
  const availability = trpc.pediu.products.availability.useMutation({
    onSuccess: () => void q.refetch(),
  });
  const callCourier = trpc.pediu.experience.delivery.broadcast.useMutation({
    onSuccess: () => void q.refetch(),
  });
  const orders = q.data ?? [];
  const pendingCount = orders.filter((order) => order.status === "Pendente").length;
  useNewOrderChime(pendingCount);
  const groups = [
    { title: "Na fila", statuses: ["Pendente", "Aceito"] },
    { title: "No fogo", statuses: ["Preparando"] },
    { title: "Na bancada", statuses: ["Pronto", "A caminho"] },
  ] as const;

  return (
    <OpsShell
      dock={<SellerDock active="orders" />}
    >
      <StoreReviewBanner />
      <OrdersOfflineNotice query={q} />
      <RefuseOrderSheet
        order={refusing}
        busy={updateStatus.isPending}
        onClose={() => setRefusing(null)}
        onConfirm={(reason) => {
          if (!refusing) return;
          updateStatus.mutate(
            { orderId: refusing.id, status: "Cancelado", reason },
            { onSuccess: () => setRefusing(null) },
          );
        }}
      />
      <View style={{ gap: 5 }}>
        <Text
          style={{
            color: theme.primary,
            fontFamily: "Nunito",
            fontSize: 12,
            fontWeight: "900",
            letterSpacing: 1.2,
          }}
        >
          COZINHA
        </Text>
        <Text
          style={{
            color: theme.ink,
            fontFamily: "Fredoka",
            fontSize: 34,
            fontWeight: "900",
            letterSpacing: -1,
          }}
        >
          Pedidos
        </Text>
        <Text style={s.muted}>
          Os pedidos novos aparecem aqui. Aceite antes do tempo acabar.
        </Text>
      </View>
      {q.isLoading ? (
        <OpsCard>
          <Text style={s.muted}>Carregando pedidos...</Text>
        </OpsCard>
      ) : null}
      {q.isError ? (
        <OpsCard>
          <EmptyState
            icon="cloud-off"
            title="Não foi possível carregar"
            body={q.error.message}
            actionLabel="Tentar de novo"
            onAction={() => void q.refetch()}
          />
        </OpsCard>
      ) : null}
      {!q.isLoading && !q.isError
        ? groups.map((group) => {
            const rows = orders.filter((order) =>
              group.statuses.includes(order.status as never),
            );
            return (
              <View key={group.title} style={{ gap: 12 }}>
                <OpsSectionTitle title={group.title} count={rows.length} />
                {rows.length ? (
                  rows.map((order) => {
                    const delivery = order.fulfillmentMode !== "pickup";
                    const next =
                      order.status === "Pronto"
                        ? delivery
                          ? undefined
                          : ("Entregue" as const)
                        : nextStatus[order.status];
                    const isFlash = order.isFlash === 1;
                    return (
                      <OpsCard
                        key={order.id}
                        style={
                          isFlash
                            ? { borderColor: theme.primary, borderWidth: 1.5 }
                            : undefined
                        }
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: 10,
                          }}
                        >
                          <View style={{ flex: 1, gap: 4 }}>
                            <Text
                              style={{
                                color: theme.ink,
                                fontFamily: "Fredoka",
                                fontSize: 23,
                                fontWeight: "900",
                              }}
                            >
                              Pedido #{order.id}
                            </Text>
                            <Text
                              style={{
                                color: theme.muted,
                                fontFamily: "Nunito",
                                fontSize: 16,
                              }}
                            >
                              {order.deliveryAddress ??
                                "Endereço informado no pedido"}
                            </Text>
                          </View>
                          <Text
                            style={{
                              color: theme.ink,
                              fontFamily: "Fredoka",
                              fontSize: 19,
                              fontWeight: "900",
                            }}
                          >
                            {money(order.total)}
                          </Text>
                        </View>
                        <View
                          style={{
                            flexDirection: "row",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <OpsBadge tone={isFlash ? "primary" : "muted"}>
                            {isFlash ? "Entrega rápida" : order.status}
                          </OpsBadge>
                          {isFlash ? (
                            <OpsBadge tone="accent">PRIORIDADE</OpsBadge>
                          ) : null}
                          {isMarket ? (
                            <OpsBadge tone="success">MERCADO</OpsBadge>
                          ) : null}
                          {order.fulfillmentMode === "pickup" ? (
                            <OpsBadge tone="muted">RETIRADA</OpsBadge>
                          ) : null}
                        </View>
                        <Text style={{ color: theme.ink, fontFamily: "Nunito", fontWeight: "800" }}>
                          {order.customerName?.trim() || "Cliente"}
                        </Text>
                        <OpsOrderLines
                          lines={[
                            ...(order.lines ?? []).map(
                              (line) =>
                                `${line.quantity}× ${line.name}${line.note ? ` · ${line.note}` : ""} · ${orderLinePrice(line.quantity, line.unitPrice)}${line.available ? "" : " · esgotado"}`,
                            ),
                            // Delivery, tip and coupon: the total adds up (QA R2-65, R3-59).
                            ...orderMoneyLines(order),
                            order.paymentLabel || "Pagamento a confirmar",
                          ].filter(Boolean)}
                        />
                        {order.status === "Pendente" && order.createdAt ? (
                          <AcceptCountdown createdAt={order.createdAt} />
                        ) : null}
                        {next ? (
                          <OpsButton
                            title={
                              order.status === "Pronto"
                                ? "Liberar retirada"
                                : actionLabel[order.status]
                            }
                            onPress={() =>
                              updateStatus.mutate({
                                orderId: order.id,
                                status: next,
                              })
                            }
                            disabled={updateStatus.isPending}
                          />
                        ) : null}
                        {order.status === "Pronto" && delivery ? (
                          courierIsAssigned(order.courierStage) ? (
                            <CourierProgressLine
                              line={
                                storeCourierLine(order.courierStage, order.courierName) ??
                                "Motoboy a caminho da loja"
                              }
                              at={order.courierStage === "at_store" ? order.courierArrivedAt : null}
                              detail={
                                order.courierStage === "at_store"
                                  ? "Entregue o pedido ao motoboy. Ele confirma a retirada na central dele."
                                  : "Deixe o pedido separado para a retirada."
                              }
                            />
                          ) : (
                            <>
                              <Text style={s.muted}>
                                {storeCourierLine(order.courierStage) ?? "Procurando motoboy…"}
                              </Text>
                              {/* An offer is out: say so instead of a button next to "Procurando motoboy…" (QA R4-03). */}
                              {order.courierStage === "searching" ? (
                                <Text style={s.muted}>{STORE_SEARCHING_HINT}</Text>
                              ) : (
                                <OpsButton
                                  title={
                                    callCourier.isPending && callCourier.variables?.orderId === order.id
                                      ? "Chamando..."
                                      : "Chamar motoboy"
                                  }
                                  onPress={() => callCourier.mutate({ orderId: order.id })}
                                  disabled={callCourier.isPending}
                                />
                              )}
                              {callCourier.isError && callCourier.variables?.orderId === order.id ? (
                                <Text
                                  accessibilityLiveRegion="polite"
                                  style={{ color: theme.primary, fontFamily: "Nunito" }}
                                >
                                  {userFacingError(callCourier.error)}
                                </Text>
                              ) : null}
                              {callCourier.data?.courierUserIds.length === 0 &&
                              callCourier.variables?.orderId === order.id ? (
                                <Text style={s.muted}>
                                  Nenhum motoboy online perto da loja agora. Tente de novo em instantes.
                                </Text>
                              ) : null}
                            </>
                          )
                        ) : null}
                        {order.status === "A caminho" ? (
                          <CourierProgressLine
                            line={storeCourierLine("to_customer") ?? "Saiu para entrega"}
                            detail={
                              order.courierName
                                ? `Com ${courierDisplayName(order.courierName)}. A entrega é concluída na central do motoboy.`
                                : "A entrega é concluída na central do motoboy."
                            }
                          />
                        ) : null}
                        {order.status === "Pendente" ? (
                          <OpsButton
                            title="Recusar pedido"
                            variant="outline"
                            onPress={() =>
                              setRefusing({ id: order.id, customerName: order.customerName })
                            }
                            disabled={updateStatus.isPending}
                          />
                        ) : null}
                        {(order.lines ?? [])
                          .filter(
                            (line, index, lines) =>
                              lines.findIndex((item) => item.productId === line.productId) === index,
                          )
                          .map((line) => (
                            <OpsButton
                              key={line.productId}
                              title={line.available ? `Esgotar ${line.name}` : `Voltar a vender ${line.name}`}
                              variant="ghost"
                              disabled={availability.isPending}
                              onPress={() =>
                                availability.mutate({
                                  productId: line.productId,
                                  available: !line.available,
                                })
                              }
                            />
                          ))}
                        <View style={{ flexDirection: "row", gap: 10 }}>
                          <OpsButton
                            title="Acompanhar"
                            variant="ghost"
                            onPress={() =>
                              router.push({
                                pathname: "/order/track",
                                params: { orderId: String(order.id) },
                              })
                            }
                            style={{ flex: 1 }}
                          />
                          {order.status === "Pronto" ||
                          order.status === "A caminho" ? (
                            <OpsButton
                              title="Entrega"
                              variant="ghost"
                              onPress={() =>
                                router.push({
                                  pathname: "/seller/delivery",
                                  params: { orderId: String(order.id) },
                                } as never)
                              }
                              style={{ flex: 1 }}
                            />
                          ) : null}
                        </View>
                        {updateStatus.isError ? (
                          <Text
                            style={{
                              color: theme.primary,
                              fontFamily: "Nunito",
                            }}
                          >
                            {userFacingError(updateStatus.error)}
                          </Text>
                        ) : null}
                      </OpsCard>
                    );
                  })
                ) : (
                  <OpsCard>
                    <Text style={s.muted}>
                      Nenhum pedido nesta etapa agora.
                    </Text>
                  </OpsCard>
                )}
              </View>
            );
          })
        : null}
      {!q.isLoading && !q.isError && !orders.length ? (
        <OpsCard>
          <EmptyState
            icon="receipt-long"
            title="Nenhum pedido ainda"
            body="Quando um cliente enviar o pedido, a fila aparecerá aqui."
            actionLabel="Ir ao catálogo"
            onAction={() => router.push("/seller/catalog")}
          />
        </OpsCard>
      ) : null}
    </OpsShell>
  );
}
