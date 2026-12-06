import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, PEDIU, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

function Metric({ label, value, tone = "ink" }: { label: string; value: number | string; tone?: "ink" | "primary" | "accent" }) {
  const bg = tone === "primary" ? THEMED_TOKENS.primarySoft : tone === "accent" ? "#FFF3C4" : THEMED_TOKENS.surface;
  const fg = tone === "primary" ? THEMED_TOKENS.primary : tone === "accent" ? THEMED_TOKENS.accentFg : THEMED_TOKENS.ink;
  return (
    <View style={[styles.metric, { backgroundColor: bg }]}>
      <Text style={[styles.metricValue, { color: fg }]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export default function AdminDashboard() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const isAdmin = user?.role === "admin";
  const overview = trpc.admin.overview.useQuery(undefined, { enabled: isAdmin, staleTime: 15_000 });

  if (authLoading) {
    return <View style={s.root}><ActivityIndicator style={{ flex: 1 }} color={PEDIU.coral} /></View>;
  }

  if (!isAdmin) {
    return (
      <Page title="Acesso restrito" eyebrow="OPERAÇÃO">
        <EmptyState
          icon="lock-outline"
          title="Área exclusiva para administradores"
          body="Sua conta não possui permissão para o console operacional Pediu."
          actionLabel="Voltar"
          onAction={() => router.back()}
        />
      </Page>
    );
  }

  const data = overview.data;

  return (
      <Page title="Console de operação" eyebrow="PEDIU · OPERAÇÃO" back={false}>
      <View style={styles.hero}>
        <MaterialIcons name="dashboard" size={22} color={THEMED_TOKENS.accent} />
        <Text style={styles.heroTitle}>Console operacional</Text>
        <Text style={styles.heroBody}>
          Acompanhe filas, lojas, pagamentos e suporte em um único painel de operação.
        </Text>
      </View>

      {overview.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
      {overview.error ? (
        <EmptyState
          icon="cloud-off"
          title="Não foi possível carregar o overview"
          body="Verifique a sessão admin e tente de novo."
          actionLabel="Recarregar"
          onAction={() => void overview.refetch()}
        />
      ) : null}

      {data ? (
        <View style={styles.metrics}>
          <Metric label="Pedidos pendentes" value={data.pendingOrders} tone="primary" />
          <Metric label="Flash hoje" value={data.flashOrdersToday} tone="accent" />
          <Metric label="Pagamentos pendentes" value={data.pendingPayments} tone="accent" />
          <Metric label="Pagamentos falhos" value={data.failedPayments} tone="primary" />
          <Metric label="Gorjetas liquidadas" value={data.tipsSettled} />
          <Metric label="Volume de gorjetas" value={`R$ ${Number(data.tipsSettledAmount).toFixed(0)}`} tone="accent" />
          <Metric label="Chamados abertos" value={data.openSupportTickets} />
          <Metric label="Lojas Flash" value={data.flashStores} tone="accent" />
        </View>
      ) : null}

      <Text style={s.sectionTitle}>Operação</Text>
      <Row icon="people-outline" title="Usuários" subtitle={data ? `${data.users} contas` : "Papéis e acesso"} onPress={() => router.push("/admin/users")} />
      <Row
        icon="two-wheeler"
        title="Entregadores"
        subtitle={data ? `${data.pendingCouriers} em análise` : "Aprovar cadastros"}
        onPress={() => router.push("/admin/couriers")}
      />
      <Row icon="storefront" title="Estabelecimentos" subtitle={data ? `${data.stores} lojas · ${data.flashStores} Flash` : "Flash, vertical e abertura"} onPress={() => router.push("/admin/stores")} />
      <Row icon="receipt-long" title="Pedidos" subtitle={data ? `${data.pendingOrders} na fila · ${data.flashOrdersToday} Flash hoje` : "Fila e filtros"} onPress={() => router.push("/admin/orders")} />
      <Row icon="savings" title="Gorjetas" subtitle={data ? `${data.tipsSettled} liquidadas · R$ ${Number(data.tipsSettledAmount).toFixed(2).replace(".", ",")}` : "Valores pagos depois da entrega"} onPress={() => router.push("/admin/tips")} />
      <Row icon="payments" title="Pagamentos" subtitle={data ? `${data.pendingPayments} pendentes · ${data.failedPayments} falhos` : "Cobranças e falhas"} onPress={() => router.push("/admin/payments")} />
      <Row icon="account-balance-wallet" title="Crédito / Fiado" subtitle={data ? `${data.creditAccounts} contas` : "Contas lojista"} onPress={() => router.push("/admin/credit")} />
      <Row icon="support-agent" title="Suporte" subtitle={data ? `${data.openSupportTickets} abertos` : "Chamados e respostas"} onPress={() => router.push("/admin/support")} />
      <Row icon="outlined-flag" title="Denúncias" subtitle="Avaliações denunciadas por clientes e lojas" onPress={() => router.push("/admin/reports" as never)} />
      <Row icon="security" title="Auditoria" subtitle="Trilha de ações administrativas" onPress={() => router.push("/admin/audit")} />
      <Row icon="auto-awesome" title="Inteligência e créditos" subtitle="Modelos, preço e o que falta configurar" onPress={() => router.push("/admin/intelligence" as never)} />

      <Card>
        <Text style={s.sectionTitle}>O que está no ar</Text>
        <Text style={s.muted}>
          Flash, Clube, Mercado e Sabor estão disponíveis. Pedido em grupo ainda não está liberado.
        </Text>
        <Pressable onPress={() => router.push("/flash")} style={styles.linkChip}>
          <Text style={styles.linkChipText}>Ver Flash no app</Text>
        </Pressable>
      </Card>
    </Page>
  );
}

const styles = themedStyleSheet(() => ({
  hero: {
    backgroundColor: THEMED_TOKENS.ink,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  heroTitle: { color: THEMED_TOKENS.white, fontSize: 22, fontWeight: "900", letterSpacing: -0.5 },
  heroBody: { color: "rgba(255,244,232,0.72)", fontSize: 12, lineHeight: 18 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: {
    width: "48%",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: THEMED_TOKENS.line,
    gap: 4,
  },
  metricValue: { fontSize: 26, fontWeight: "900", letterSpacing: -0.8 },
  metricLabel: { color: THEMED_TOKENS.muted, fontSize: 11, fontWeight: "700" },
  linkChip: {
    alignSelf: "flex-start",
    marginTop: 8,
    backgroundColor: THEMED_TOKENS.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  linkChipText: { color: THEMED_TOKENS.primary, fontWeight: "800", fontSize: 12 },
}));
