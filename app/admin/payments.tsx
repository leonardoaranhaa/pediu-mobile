import { Text, View } from "react-native";
import { AdminGate, AdminListState } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { formatBrl, paymentMethodLabel } from "@/shared/admin-audit";

const statusLabel: Record<string, string> = {
  pending: "Pendente",
  paid: "Pago",
  failed: "Falhou",
  cancelled: "Cancelado",
};

export default function AdminPaymentsPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const query = trpc.admin.payments.useQuery({ limit: 50, offset: 0 }, { enabled: allowed });
  const rows = query.data ?? [];
  const paidTotal = rows
    .filter((payment) => payment.status === "paid")
    .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0);
  const pendingTotal = rows
    .filter((payment) => payment.status === "pending")
    .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0);

  return (
    <AdminGate title="Pagamentos" loading={loading} allowed={allowed}>
      <Page title="Pagamentos" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Cobranças</Text>
          <Text style={s.muted}>Acompanhe as cobranças e o que falhou. Estornos seguem a regra de pagamento combinada.</Text>
          {rows.length ? (
            <Text style={s.body}>
              Nesta lista: {formatBrl(paidTotal)} pagos · {formatBrl(pendingTotal)} pendentes
            </Text>
          ) : null}
        </Card>
        <AdminListState
          query={query}
          what="os pagamentos"
          empty={<EmptyState icon="payments" title="Nenhuma cobrança" body="Pedidos com pagamento geram registros aqui." />}
        />
        {rows.map((payment) => (
          <Row
            key={payment.id}
            icon={payment.status === "failed" ? "error-outline" : "payments"}
            title={`${payment.amount ? formatBrl(payment.amount) : "Valor indisponível"} · ${statusLabel[payment.status] ?? payment.status}`}
            subtitle={`${paymentMethodLabel(payment.method)} · pedido #${payment.orderId}${payment.storeName ? ` · ${payment.storeName}` : ""} · ${new Date(payment.createdAt).toLocaleString("pt-BR")}${payment.transactionId ? ` · transação ${payment.transactionId}` : ""}`}
            right={<View />}
          />
        ))}
      </Page>
    </AdminGate>
  );
}
