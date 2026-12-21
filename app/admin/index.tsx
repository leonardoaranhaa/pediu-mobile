import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { AdminGate, AdminListState } from "@/components/admin/admin-ui";
import { Card, Page, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { sendAppTestError } from "@/lib/_core/sentry";
import { formatBrl } from "@/shared/admin-audit";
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
  const sentryTest = trpc.system.sentryTest.useMutation();
  const [sentryResult, setSentryResult] = useState<string | null>(null);

  const runSentryTest = async () => {
    const appSent = sendAppTestError();
    let serverSent = false;
    try {
      serverSent = (await sentryTest.mutateAsync()).sent;
    } catch {
      serverSent = false;
    }
    setSentryResult(
      `App: ${appSent ? "erro de teste enviado" : "monitoramento desligado"} · Servidor: ${
        serverSent ? "erro de teste enviado" : "monitoramento desligado"
      }`,
    );
  };

  if (authLoading || !isAdmin)
    return <AdminGate title="Painel do Pediu" loading={authLoading} allowed={isAdmin}>{null}</AdminGate>;

  const data = overview.data;

  return (
      <Page
        title="Painel do Pediu"
        eyebrow="EQUIPE PEDIU"
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/account/profile"))}
      >
      <View style={styles.hero}>
        <MaterialIcons name="dashboard" size={22} color={THEMED_TOKENS.accent} />
        <Text style={styles.heroTitle}>Painel da equipe</Text>
        <Text style={styles.heroBody}>
          Acompanhe filas, lojas, pagamentos e suporte em um único painel de operação.
        </Text>
      </View>

      <AdminListState query={overview} what="os números" empty={null} />

      {data ? (
        <View style={styles.metrics}>
          <Metric label="Pedidos pendentes" value={data.pendingOrders} tone="primary" />
          <Metric label="Flash hoje" value={data.flashOrdersToday} tone="accent" />
          <Metric label="Pagamentos pendentes" value={data.pendingPayments} tone="accent" />
          <Metric label="Pagamentos falhos" value={data.failedPayments} tone="primary" />
          <Metric label="Gorjetas repassadas" value={data.tipsSettled} />
          <Metric label="Volume de gorjetas" value={formatBrl(data.tipsSettledAmount)} tone="accent" />
          <Metric label="Chamados abertos" value={data.openSupportTickets} />
          <Metric label="Lojas Flash" value={data.flashStores} tone="accent" />
        </View>
      ) : null}

      <Text style={s.sectionTitle}>Operação</Text>
      <Row icon="people-outline" title="Usuários" subtitle={data ? `${data.users} contas · buscar por nome ou e-mail` : "Buscar contas e gerar código de senha"} onPress={() => router.push("/admin/users")} />
      <Row
        icon="two-wheeler"
        title="Entregadores"
        subtitle={data ? `${data.pendingCouriers} em análise` : "Aprovar cadastros"}
        onPress={() => router.push("/admin/couriers")}
      />
      <Row
        icon="storefront"
        title="Estabelecimentos"
        subtitle={data ? `${data.pendingStores} em análise · ${data.stores} lojas · ${data.flashStores} Flash` : "Aprovar lojas, Flash e abertura"}
        onPress={() => router.push("/admin/stores")}
      />
      <Row icon="receipt-long" title="Pedidos" subtitle={data ? `${data.pendingOrders} na fila · ${data.flashOrdersToday} Flash hoje` : "Fila e filtros"} onPress={() => router.push("/admin/orders")} />
      <Row icon="savings" title="Gorjetas" subtitle={data ? `${data.tipsSettled} repassadas · ${formatBrl(data.tipsSettledAmount)}` : "Valores pagos depois da entrega"} onPress={() => router.push("/admin/tips")} />
      <Row icon="payments" title="Pagamentos" subtitle={data ? `${data.pendingPayments} pendentes · ${data.failedPayments} falhos` : "Cobranças e falhas"} onPress={() => router.push("/admin/payments")} />
      <Row icon="account-balance-wallet" title="Crédito / Fiado" subtitle={data ? `${data.creditAccounts} contas de fiado` : "Contas de fiado das lojas"} onPress={() => router.push("/admin/credit")} />
      <Row icon="support-agent" title="Suporte" subtitle={data ? `${data.openSupportTickets} abertos` : "Chamados e respostas"} onPress={() => router.push("/admin/support")} />
      <Row icon="outlined-flag" title="Denúncias" subtitle={data ? `${data.openReviewReports} aguardando · avaliações denunciadas` : "Avaliações denunciadas por clientes e lojas"} onPress={() => router.push("/admin/reports" as never)} />
      <Row icon="security" title="Auditoria" subtitle="Quem decidiu o quê, e por quê" onPress={() => router.push("/admin/audit")} />
      <Row icon="auto-awesome" title="Inteligência e créditos" subtitle="Modelos, preço, uso por loja e anúncios" onPress={() => router.push("/admin/intelligence" as never)} />

      <Card>
        <Text style={s.sectionTitle}>Monitoramento de erros</Text>
        <Text style={s.muted}>
          Envia um erro de teste do app e do servidor para o Sentry. Use depois de configurar as chaves.
        </Text>
        <Pressable
          onPress={runSentryTest}
          disabled={sentryTest.isPending}
          style={styles.linkChip}
          accessibilityRole="button"
          accessibilityLabel="Enviar erro de teste"
        >
          <Text style={styles.linkChipText}>
            {sentryTest.isPending ? "Enviando..." : "Enviar erro de teste"}
          </Text>
        </Pressable>
        {sentryResult ? <Text style={s.muted}>{sentryResult}</Text> : null}
      </Card>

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
    flexGrow: 1,
    flexBasis: "40%",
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
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: "center",
  },
  linkChipText: { color: THEMED_TOKENS.primary, fontWeight: "800", fontSize: 12 },
}));
