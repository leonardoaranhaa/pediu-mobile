import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Text,
  View,
} from "react-native";
import { AdminChip, AdminGate } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, PEDIU, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

const DEST_LABEL: Record<string, string> = {
  courier: "Entregador",
  store: "Loja",
  platform_pool: "Fundo do Pediu",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  settled: "Repassada",
  reversed: "Estornada",
};

type TipStatus = "pending" | "settled" | "reversed";
type TipDestination = "courier" | "store" | "platform_pool";

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return <AdminChip label={label} tone={active ? "selected" : "neutral"} onPress={onPress} />;
}

export default function AdminTipsPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const [status, setStatus] = useState<TipStatus | undefined>(undefined);
  const [destination, setDestination] = useState<TipDestination | undefined>(
    undefined,
  );

  const query = trpc.admin.tips.useQuery(
    { limit: 50, offset: 0, status, destination },
    { enabled: allowed },
  );
  const overview = trpc.admin.overview.useQuery(undefined, {
    enabled: allowed,
    staleTime: 15_000,
  });

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const settledSum = useMemo(() => {
    return rows
      .filter((row) => row.status === "settled")
      .reduce((sum, row) => sum + Number(row.amount), 0);
  }, [rows]);

  return (
    <AdminGate title="Gorjetas" loading={loading} allowed={allowed}>
    <Page title="Gorjetas" eyebrow="PAINEL DO PEDIU">
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>GORJETAS</Text>
        <Text style={styles.heroTitle}>Para onde foi cada gorjeta</Text>
        <Text style={styles.heroBody}>
          Depois da entrega, a gorjeta fica registrada para o entregador, a loja
          ou o fundo do Pediu. O pagamento automático ainda não está ligado.
        </Text>
      </View>

      {overview.data ? (
        <View style={styles.metrics}>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>{overview.data.tipsSettled}</Text>
            <Text style={styles.metricLabel}>Repassadas</Text>
          </View>
          <View style={[styles.metric, styles.metricAccent]}>
            <Text
              style={[styles.metricValue, { color: THEMED_TOKENS.accentFg }]}
            >
              R${" "}
              {Number(overview.data.tipsSettledAmount)
                .toFixed(2)
                .replace(".", ",")}
            </Text>
            <Text style={styles.metricLabel}>Valor repassado</Text>
          </View>
          <View style={styles.metric}>
            <Text style={[styles.metricValue, { color: THEMED_TOKENS.primary }]}>
              {overview.data.tipsPending}
            </Text>
            <Text style={styles.metricLabel}>Pendentes</Text>
          </View>
        </View>
      ) : null}

      <Card>
        <Text style={s.sectionTitle}>Filtros</Text>
        <Text style={s.label}>SITUAÇÃO</Text>
        <View style={styles.chips}>
          <Chip
            label="Todos"
            active={status === undefined}
            onPress={() => setStatus(undefined)}
          />
          <Chip
            label="Repassada"
            active={status === "settled"}
            onPress={() => setStatus("settled")}
          />
          <Chip
            label="Pendente"
            active={status === "pending"}
            onPress={() => setStatus("pending")}
          />
          <Chip
            label="Estornada"
            active={status === "reversed"}
            onPress={() => setStatus("reversed")}
          />
        </View>
        <Text style={s.label}>DESTINO</Text>
        <View style={styles.chips}>
          <Chip
            label="Todos"
            active={destination === undefined}
            onPress={() => setDestination(undefined)}
          />
          <Chip
            label="Entregador"
            active={destination === "courier"}
            onPress={() => setDestination("courier")}
          />
          <Chip
            label="Loja"
            active={destination === "store"}
            onPress={() => setDestination("store")}
          />
          <Chip
            label="Fundo do Pediu"
            active={destination === "platform_pool"}
            onPress={() => setDestination("platform_pool")}
          />
        </View>
        {rows.length ? (
          <Text style={s.muted}>
            Nesta página: {rows.length} registro(s) · repassadas R${" "}
            {settledSum.toFixed(2).replace(".", ",")}
          </Text>
        ) : null}
      </Card>

      {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
      {query.error ? (
        <EmptyState
          icon="cloud-off"
          title="Não foi possível carregar gorjetas"
          body="Confira a conexão e tente de novo."
          actionLabel="Recarregar"
          onAction={() => void query.refetch()}
        />
      ) : null}
      {!query.isLoading && !query.error && !rows.length ? (
        <EmptyState
          icon="savings"
          title="Nenhuma gorjeta neste filtro"
          body="Quando um pedido com gorjeta for entregue, o repasse aparece aqui."
        />
      ) : null}

      {rows.map((tip) => (
        <Row
          key={tip.id}
          icon={
            tip.destination === "courier"
              ? "two-wheeler"
              : tip.destination === "store"
                ? "storefront"
                : "account-balance"
          }
          title={`#${tip.id} · ${STATUS_LABEL[tip.status] ?? tip.status} · R$ ${Number(tip.amount).toFixed(2).replace(".", ",")}`}
          subtitle={`Pedido #${tip.orderId} · ${tip.storeName ?? `loja #${tip.storeId}`} · ${DEST_LABEL[tip.destination] ?? tip.destination}${tip.recipientUserId ? ` · para ${tip.recipientName ?? `conta #${tip.recipientUserId}`}` : " · sem destinatário"}${tip.note ? ` · ${tip.note}` : ""}`}
          right={<View />}
        />
      ))}
    </Page>
    </AdminGate>
  );
}

const styles = themedStyleSheet(() => ({
  hero: {
    backgroundColor: THEMED_TOKENS.ink,
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  heroEyebrow: {
    color: THEMED_TOKENS.accent,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: THEMED_TOKENS.white,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  heroBody: {
    color: "rgba(255,244,232,0.72)",
    fontSize: 12,
    lineHeight: 18,
  },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: {
    width: "48%",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: THEMED_TOKENS.line,
    backgroundColor: THEMED_TOKENS.surface,
    gap: 4,
  },
  metricAccent: { backgroundColor: "#FFF3C4" },
  metricValue: {
    color: THEMED_TOKENS.text,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.6,
  },
  metricLabel: { color: THEMED_TOKENS.muted, fontSize: 11, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
}));
