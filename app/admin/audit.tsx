import { ActivityIndicator, Text, View } from "react-native";
import { AdminGate } from "@/components/admin/admin-ui";
import { Card, Page, Row, s, PEDIU } from "@/components/pediu-page";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/hooks/use-auth";
import { describeAuditEntry } from "@/shared/admin-audit";

export default function AdminAudit() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const query = trpc.admin.audit.useQuery({ limit: 50, offset: 0 }, { enabled: allowed });

  return (
    <AdminGate title="Auditoria" loading={loading} allowed={allowed}>
      <Page title="Auditoria" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.muted}>O que a equipe decidiu, sobre quem, por quem e por quê. Os mais recentes primeiro.</Text>
          {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
          {query.error ? <Text style={{ color: PEDIU.danger }}>Não foi possível carregar a auditoria.</Text> : null}
          {!query.isLoading && !query.error && (query.data?.length ?? 0) === 0 ? <Text style={s.muted}>Nenhuma ação registrada.</Text> : null}
          {query.data?.map((entry) => {
            const view = describeAuditEntry(entry, entry.createdAt);
            return <Row key={entry.id} icon="history" title={view.title} subtitle={view.detail} right={<View />} />;
          })}
        </Card>
      </Page>
    </AdminGate>
  );
}
