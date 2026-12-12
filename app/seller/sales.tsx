import { Text, View } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { SellerDock } from "@/components/seller-dock";
import { Page, Card, Row, s, PEDIU } from "@/components/pediu-page";
import { saleSplit } from "@/shared/pilot-ops";
import { orderDiscountLine } from "@/lib/order-copy";

const PAYMENT_LABELS: Record<string, string> = {
  pix: "PIX",
  cash: "Dinheiro",
  fiado: "Fiado",
  card: "Cartão",
  card_credit: "Cartão de crédito",
  card_debit: "Cartão de débito",
};

function money(value: unknown) {
  return `R$ ${Number(value ?? 0)
    .toFixed(2)
    .replace(".", ",")}`;
}

function when(value: Date | string) {
  const date = new Date(value);
  return `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

/** The sales the panel total adds up: delivered orders and the ones typed at the counter. */
export default function SellerSalesPage() {
  const { user } = useAuth();
  const q = trpc.pediu.sales.mine.useQuery(undefined, {
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });
  const rows = q.data ?? [];
  // The store's part only: an app order's delivery fee and tip pay the delivery (QA R3-08).
  const total = rows.reduce((sum, sale) => sum + saleSplit(sale).store, 0);
  const delivery = rows.reduce((sum, sale) => sum + saleSplit(sale).delivery, 0);
  return (
    <Page title="Vendas" eyebrow="HISTÓRICO" dock={<SellerDock active="home" />}>
      <Card>
        <Text style={s.label}>VALOR DA LOJA NAS VENDAS REGISTRADAS</Text>
        <Text style={{ color: PEDIU.ink, fontSize: 30, fontWeight: "900" }}>{money(total)}</Text>
        <Text style={s.muted}>
          {rows.length === 1 ? "1 venda" : `${rows.length} vendas`}: pedidos entregues pelo app e vendas
          registradas no balcão.
        </Text>
        {delivery > 0 ? (
          <Text style={s.muted}>
            Fora desse valor: {money(delivery)} de taxa de entrega e gorjeta, que os clientes pagaram
            pela entrega.
          </Text>
        ) : null}
      </Card>
      <Card>
        {q.isLoading ? <Text style={s.muted}>Carregando vendas...</Text> : null}
        {q.isError ? <Text style={{ color: PEDIU.danger }}>{q.error.message}</Text> : null}
        {!q.isLoading && !rows.length ? (
          <Text style={s.muted}>Nenhuma venda registrada ainda.</Text>
        ) : null}
        <View style={{ gap: 8 }}>
          {rows.map((sale) => {
            const split = saleSplit(sale);
            const paid = split.delivery > 0
              ? ` · Total ${money(split.total)}, inclui ${split.tip > 0 ? "entrega e gorjeta" : "entrega"} de ${money(split.delivery)}`
              : "";
            // The coupon came off the store's part: said, so the sum is clear (QA R3-59).
            const coupon = orderDiscountLine(sale);
            const couponNote = coupon ? ` · ${coupon}, já descontado do valor da loja` : "";
            return (
              <Row
                key={sale.id}
                icon={sale.orderId ? "receipt-long" : "point-of-sale"}
                title={`${money(split.store)}${split.delivery > 0 ? " da loja" : ""} · ${PAYMENT_LABELS[sale.paymentMethod] ?? sale.paymentMethod}`}
                subtitle={`${sale.orderId ? `Pedido #${sale.orderId}` : "Venda no balcão"}${paid}${couponNote} · ${when(sale.createdAt)}${sale.note ? ` · ${sale.note}` : ""}`}
                right={<View />}
              />
            );
          })}
        </View>
      </Card>
    </Page>
  );
}
