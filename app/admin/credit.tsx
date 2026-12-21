import { Text, View } from "react-native";
import { AdminGate, AdminListState } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { formatBrl } from "@/shared/admin-audit";

export default function AdminCreditPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const query = trpc.admin.creditOverview.useQuery(undefined, { enabled: allowed });
  const totals = (query.data ?? []).reduce(
    (sum, row) => ({
      open: sum.open + Number(row.open),
      overdue: sum.overdue + Number(row.overdue),
      overdueAccounts: sum.overdueAccounts + row.overdueAccounts,
    }),
    { open: 0, overdue: 0, overdueAccounts: 0 },
  );

  return (
    <AdminGate title="Crédito / Fiado" loading={loading} allowed={allowed}>
      <Page title="Crédito / Fiado" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Fiado das lojas</Text>
          <Text style={s.muted}>
            Cada loja dá o crédito e assume o risco; o Pediu só registra. Aqui aparecem os totais por loja, sem o nome dos clientes. Os pontos do Clube Pediu ficam separados.
          </Text>
          {query.data?.length ? (
            <Text style={s.muted}>
              Em aberto: {formatBrl(totals.open)} · Vencido: {formatBrl(totals.overdue)} em {totals.overdueAccounts} {totals.overdueAccounts === 1 ? "conta" : "contas"}
            </Text>
          ) : null}
        </Card>
        <AdminListState
          query={query}
          what="o fiado das lojas"
          empty={<EmptyState icon="account-balance-wallet" title="Nenhuma conta de fiado" body="Os lojistas liberam fiado para clientes no painel da loja." />}
        />
        {query.data?.map((row) => (
          <Row
            key={row.storeId}
            icon="account-balance-wallet"
            title={row.storeName}
            subtitle={`${row.accounts} ${row.accounts === 1 ? "conta" : "contas"} (${row.linked} no app) · em aberto ${formatBrl(row.open)} de ${formatBrl(row.limits)} liberados${row.overdueAccounts ? ` · vencido ${formatBrl(row.overdue)} em ${row.overdueAccounts}` : ""}`}
            right={<View />}
          />
        ))}
      </Page>
    </AdminGate>
  );
}
