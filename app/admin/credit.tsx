import { ActivityIndicator, Text, View } from "react-native";
import { AdminGate } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, PEDIU, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { formatBrl } from "@/shared/admin-audit";

export default function AdminCreditPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const query = trpc.admin.credit.useQuery({ limit: 50, offset: 0 }, { enabled: allowed });

  return (
    <AdminGate title="Crédito / Fiado" loading={loading} allowed={allowed}>
      <Page title="Crédito / Fiado" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Contas de fiado das lojas</Text>
          <Text style={s.muted}>
            Cada loja libera fiado para os próprios clientes. Aqui aparecem só essas contas; os pontos do Clube Pediu ficam separados.
          </Text>
        </Card>
        {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
        {query.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>Não foi possível carregar as contas de fiado.</Text> : null}
        {!query.isLoading && !query.error && !(query.data?.length ?? 0) ? (
          <EmptyState icon="account-balance-wallet" title="Nenhuma conta de fiado" body="Os lojistas liberam fiado para clientes no painel da loja." />
        ) : null}
        {query.data?.map((customer) => (
          <Row
            key={customer.id}
            icon="account-balance-wallet"
            title={customer.name}
            subtitle={`Loja #${customer.storeId} · deve ${formatBrl(customer.balance)} · limite ${formatBrl(customer.creditLimit)}`}
            right={<View />}
          />
        ))}
      </Page>
    </AdminGate>
  );
}
