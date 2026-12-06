import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/pressable";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Page, PEDIU, s, themedStyleSheet } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { confirmAction } from "@/lib/confirm";
import { trpc } from "@/lib/trpc";
import {
  REVIEW_REPORT_STATUS_LABELS,
  reviewAuthorFirstName,
  reviewReportReasonLabel,
  type ReviewReportStatus,
} from "@/shared/review-reports";

function when(value: Date | string) {
  const date = new Date(value);
  return `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })} às ${date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

const FILTERS = [
  { key: "open", label: "Aguardando" },
  { key: "all", label: "Todas" },
] as const;

/**
 * Reported reviews (Google Play UGC policy). The admin removes the review for
 * everyone (its author gets the reason) or keeps it; either can be undone.
 */
export default function AdminReportsPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const [filter, setFilter] = useState<"open" | "all">("open");
  const utils = trpc.useUtils();
  const query = trpc.admin.reviewReports.useQuery({ status: filter, limit: 50, offset: 0 }, { enabled: allowed });
  const resolve = trpc.admin.reviewReportResolve.useMutation({
    onSuccess: async () => {
      await utils.admin.reviewReports.invalidate();
    },
  });

  if (loading) return <Page title="Denúncias" eyebrow="OPERAÇÃO"><ActivityIndicator color={PEDIU.coral} /></Page>;
  if (!allowed) {
    return (
      <Page title="Acesso restrito" eyebrow="OPERAÇÃO">
        <EmptyState icon="lock-outline" title="Somente administradores" body="Denúncias de avaliações exigem papel admin." actionLabel="Voltar" onAction={() => router.back()} />
      </Page>
    );
  }

  const decide = async (reportId: number, decision: "remove" | "keep", authorName: string) => {
    const ok = await confirmAction(
      decision === "remove"
        ? {
            title: `Retirar a avaliação de ${authorName}?`,
            message: "Ela some da página da loja e da nota média para todos. O autor recebe um aviso com o motivo.",
            confirmText: "Retirar",
            cancelText: "Voltar",
            destructive: true,
          }
        : {
            title: `Manter a avaliação de ${authorName}?`,
            message: "Ela continua na página da loja. Quem denunciou segue sem vê-la.",
            confirmText: "Manter",
            cancelText: "Voltar",
          },
    );
    if (ok) resolve.mutate({ reportId, decision });
  };

  return (
    <Page title="Denúncias" eyebrow="OPERAÇÃO">
      <Card>
        <Text style={s.sectionTitle}>Avaliações denunciadas</Text>
        <Text style={s.muted}>
          Clientes e lojas denunciam avaliações ofensivas, falsas ou com dados pessoais. Retire as que quebram as
          regras; as decisões ficam na auditoria.
        </Text>
        <View accessibilityRole="radiogroup" style={styles.filters}>
          {FILTERS.map((item) => {
            const selected = filter === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setFilter(item.key)}
                style={[styles.chip, selected && styles.chipOn]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
      {query.error ? <Text style={styles.error}>Não foi possível carregar as denúncias. {query.error.message}</Text> : null}
      {resolve.error ? <Text style={styles.error}>{resolve.error.message}</Text> : null}
      {!query.isLoading && !query.error && !(query.data?.length ?? 0) ? (
        <EmptyState
          icon="outlined-flag"
          title={filter === "open" ? "Nenhuma denúncia aguardando" : "Nenhuma denúncia ainda"}
          body="Quando alguém denunciar uma avaliação, ela aparece aqui."
        />
      ) : null}
      {query.data?.map((report) => {
        const authorName = reviewAuthorFirstName(report.authorName);
        const status = report.status as ReviewReportStatus;
        const hidden = Boolean(report.hiddenAt);
        const busy = resolve.isPending && resolve.variables?.reportId === report.id;
        return (
          <Card key={report.id}>
            <Text style={s.rowTitle}>
              {`Avaliação de ${report.authorName?.trim() || authorName} · ${report.storeName ?? `loja #${report.storeId}`}`}
            </Text>
            <Text style={s.muted}>
              {`${report.rating} de 5 · escrita em ${when(report.reviewCreatedAt)}${hidden ? " · fora do ar" : ""}`}
            </Text>
            <Text style={styles.quote}>{report.comment?.trim() ? `“${report.comment.trim()}”` : "Sem comentário."}</Text>
            <Text style={s.body}>
              {`Motivo: ${reviewReportReasonLabel(report.reason)}${report.details ? ` · “${report.details}”` : ""}`}
            </Text>
            <Text style={s.muted}>
              {`Denunciada por ${report.reporterName?.trim() || `usuário #${report.reporterId}`} em ${when(report.createdAt)}${
                report.reportCount > 1 ? ` · ${report.reportCount} denúncias nesta avaliação` : ""
              }`}
            </Text>
            <Text style={[styles.status, status === "removed" && styles.statusRemoved]}>
              {REVIEW_REPORT_STATUS_LABELS[status] ?? status}
            </Text>
            <View style={styles.actions}>
              {status !== "removed" ? (
                <Pressable
                  accessibilityLabel={`Retirar avaliação de ${authorName}`}
                  disabled={busy}
                  accessibilityState={{ disabled: busy }}
                  onPress={() => void decide(report.id, "remove", authorName)}
                  style={[styles.action, styles.actionDanger, busy && styles.disabled]}
                >
                  <Text style={styles.actionDangerText}>{busy ? "Salvando..." : "Retirar avaliação"}</Text>
                </Pressable>
              ) : null}
              {status !== "kept" ? (
                <Pressable
                  accessibilityLabel={`${status === "removed" ? "Voltar a mostrar" : "Manter"} avaliação de ${authorName}`}
                  disabled={busy}
                  accessibilityState={{ disabled: busy }}
                  onPress={() => void decide(report.id, "keep", authorName)}
                  style={[styles.action, busy && styles.disabled]}
                >
                  <Text style={styles.actionText}>{status === "removed" ? "Voltar a mostrar" : "Manter avaliação"}</Text>
                </Pressable>
              ) : null}
            </View>
          </Card>
        );
      })}
    </Page>
  );
}

const styles = themedStyleSheet(() => ({
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PEDIU.line,
    backgroundColor: PEDIU.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: { backgroundColor: PEDIU.coral, borderColor: PEDIU.coral },
  chipText: { color: PEDIU.ink, fontWeight: "800", fontSize: 14 },
  chipTextOn: { color: PEDIU.onPrimary },
  error: { color: PEDIU.danger, fontWeight: "700" },
  quote: { color: PEDIU.ink, fontSize: 15, lineHeight: 21, fontStyle: "italic" },
  status: { color: PEDIU.muted, fontSize: 13, fontWeight: "900" },
  statusRemoved: { color: PEDIU.danger },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  action: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PEDIU.line,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: PEDIU.ink, fontWeight: "800", fontSize: 14 },
  actionDanger: { backgroundColor: PEDIU.danger, borderColor: PEDIU.danger },
  actionDangerText: { color: PEDIU.card, fontWeight: "900", fontSize: 14 },
  disabled: { opacity: 0.5 },
}));
