import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AdminChip, AdminGate } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, PEDIU, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { formatBrl, paymentMethodLabel } from "@/shared/admin-audit";

const STATUS_FILTERS = [
  { label: "Todos", value: undefined },
  { label: "Pendente", value: "Pendente" as const },
  { label: "A caminho", value: "A caminho" as const },
  { label: "Entregue", value: "Entregue" as const },
  { label: "Cancelado", value: "Cancelado" as const },
];

const PAYMENT_STATUS: Record<string, string> = {
  pending: "pendente",
  paid: "pago",
  failed: "falhou",
  cancelled: "cancelado",
};

type OrderStatus = "Pendente" | "Aceito" | "Preparando" | "Pronto" | "A caminho" | "Entregue" | "Cancelado";

function OrderDetail({ orderId }: { orderId: number }) {
  const detail = trpc.admin.orderDetail.useQuery({ orderId });
  if (detail.isLoading) return <ActivityIndicator color={PEDIU.coral} />;
  if (detail.error || !detail.data)
    return <Text style={{ color: PEDIU.danger }}>{detail.error?.message ?? "Pedido não encontrado."}</Text>;
  const { order, items, payments, storeName, customerName, courierName } = detail.data;
  const itemsTotal = items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  return (
    <View style={{ gap: 6, paddingHorizontal: 4, paddingBottom: 8 }}>
      <Text style={s.body}>Loja: {storeName ?? `#${order.storeId}`}</Text>
      <Text style={s.body}>Cliente: {customerName ?? `#${order.customerId}`}</Text>
      <Text style={s.body}>
        Entrega: {order.fulfillmentMode === "pickup" ? "retirada na loja" : order.deliveryAddress ?? "endereço não informado"}
        {courierName ? ` · entregador ${courierName}` : ""}
      </Text>
      <Text style={s.label}>ITENS</Text>
      {items.length ? (
        items.map((item) => (
          <Text key={item.id} style={s.body}>
            {item.quantity}× {item.productName ?? "Produto removido"} · {formatBrl(Number(item.unitPrice) * item.quantity)}
            {item.note ? ` · obs.: ${item.note}` : ""}
          </Text>
        ))
      ) : (
        <Text style={s.muted}>Nenhum item registrado.</Text>
      )}
      <Text style={s.muted}>
        Itens {formatBrl(itemsTotal)} · entrega {formatBrl(order.deliveryFeeSnapshot)}
        {Number(order.discount) > 0 ? ` · desconto ${formatBrl(order.discount)}` : ""}
        {Number(order.tipAmount) > 0 ? ` · gorjeta ${formatBrl(order.tipAmount)}` : ""} · total {formatBrl(order.total)}
      </Text>
      <Text style={s.muted}>
        Pagamento:{" "}
        {payments.length
          ? payments.map((payment) => `${paymentMethodLabel(payment.method)} (${PAYMENT_STATUS[payment.status] ?? payment.status})`).join(", ")
          : "sem registro"}
      </Text>
      {order.cancelReason ? <Text style={s.muted}>Motivo do cancelamento: {order.cancelReason}</Text> : null}
    </View>
  );
}

export default function AdminOrdersPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const [status, setStatus] = useState<OrderStatus | undefined>(undefined);
  const [flashOnly, setFlashOnly] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const query = trpc.admin.orders.useQuery(
    { limit: 50, offset: 0, status, flash: flashOnly ? true : undefined },
    { enabled: allowed },
  );
  const overview = trpc.admin.overview.useQuery(undefined, { enabled: allowed, staleTime: 15_000 });

  return (
    <AdminGate title="Pedidos" loading={loading} allowed={allowed}>
      <Page title="Pedidos" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Fila de pedidos</Text>
          <Text style={s.muted}>
            {overview.data
              ? `${overview.data.pendingOrders} pendentes · ${overview.data.flashOrdersToday} Flash hoje. Toque num pedido para ver os itens.`
              : "Filtre por situação e por Flash. Toque num pedido para ver os itens."}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {STATUS_FILTERS.map((item) => (
              <AdminChip
                key={item.label}
                label={item.label}
                tone={status === item.value ? "selected" : "neutral"}
                onPress={() => setStatus(item.value)}
              />
            ))}
            <AdminChip label="Só Flash" tone={flashOnly ? "accent" : "neutral"} onPress={() => setFlashOnly((value) => !value)} />
          </View>
        </Card>
        {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
        {query.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>Não foi possível carregar os pedidos.</Text> : null}
        {!query.isLoading && !query.error && !(query.data?.length ?? 0) ? (
          <EmptyState icon="receipt-long" title="Nenhum pedido neste filtro" body="Ajuste o filtro ou aguarde novos pedidos." />
        ) : null}
        {query.data?.map((order) => {
          const open = openId === order.id;
          return (
            <View key={order.id} style={{ gap: 4 }}>
              <Row
                icon={order.isFlash ? "bolt" : "receipt-long"}
                title={`#${order.id} · ${order.status}${order.isFlash ? " · Flash" : ""} · ${formatBrl(order.total)}`}
                subtitle={`${order.storeName ?? `Loja #${order.storeId}`} · ${order.customerName ?? `cliente #${order.customerId}`} · ${new Date(order.createdAt).toLocaleString("pt-BR")}`}
                onPress={() => setOpenId(open ? null : order.id)}
                accessibility={{ accessibilityState: { expanded: open }, accessibilityHint: open ? "Fecha os detalhes" : "Mostra itens, pessoas e pagamento" }}
                right={<MaterialIcons name={open ? "expand-less" : "expand-more"} size={22} color={PEDIU.muted} />}
              />
              {open ? <OrderDetail orderId={order.id} /> : null}
            </View>
          );
        })}
      </Page>
    </AdminGate>
  );
}
