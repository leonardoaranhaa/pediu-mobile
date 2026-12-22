import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { AdminChip, AdminGate, ReasonPanel } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Field, Page, PEDIU, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { maskPhoneTyping } from "@/lib/br-fields";
import { phoneError } from "@/lib/signup-validation";
import { trpc } from "@/lib/trpc";
import { ACCOUNT_ROLE_LABELS, accountDisplayName, formatRating, REVIEW_TARGET_LABELS } from "@/shared/admin-profile";
import { describeAuditEntry, formatBrl } from "@/shared/admin-audit";

const TICKET_LABELS: Record<string, string> = {
  open: "Aberto",
  in_progress: "Em atendimento",
  resolved: "Resolvido",
  closed: "Encerrado",
};
const STORE_APPROVAL: Record<string, string> = { pending: "Em análise", approved: "Aprovada", rejected: "Recusada" };
const COURIER_STATUS: Record<string, string> = {
  pending: "Em análise",
  approved: "Aprovado",
  rejected: "Recusado",
  suspended: "Suspenso",
};
const VEHICLE: Record<string, string> = { bike: "Bicicleta", moto: "Moto", car: "Carro" };
const FIADO_STATUS: Record<string, string> = { active: "Ativa", blocked: "Bloqueada" };

type Tab = "resumo" | "avaliacoes" | "chamados" | "historico";
const TABS: { key: Tab; label: string }[] = [
  { key: "resumo", label: "Resumo" },
  { key: "avaliacoes", label: "Avaliações" },
  { key: "chamados", label: "Chamados" },
  { key: "historico", label: "Histórico" },
];

type Review = {
  id: number;
  orderId: number;
  target: string;
  rating: number;
  comment: string | null;
  hidden: boolean;
  createdAt: Date | string;
  otherName: string | null;
};

function date(value: Date | string | null | undefined) {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "—";
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Text style={{ color: PEDIU.ink, lineHeight: 22 }}>
      <Text style={{ fontWeight: "800" }}>{label}: </Text>
      {value}
    </Text>
  );
}

export default function AdminUserProfilePage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const params = useLocalSearchParams<{ id?: string }>();
  const userId = Number(params.id);
  const valid = Number.isInteger(userId) && userId > 0;
  const utils = trpc.useUtils();
  const query = trpc.admin.userProfile.useQuery({ userId: valid ? userId : 1 }, { enabled: allowed && valid });
  const [tab, setTab] = useState<Tab>("resumo");
  const refresh = () => {
    void query.refetch();
    void utils.admin.users.invalidate();
    void utils.admin.audit.invalidate();
  };

  // Editing name and phone (account and store). E-mail and password stay with the person.
  const [editing, setEditing] = useState<"account" | "store" | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const userUpdate = trpc.admin.userUpdate.useMutation({ onSuccess: () => { setEditing(null); refresh(); } });
  const storeUpdate = trpc.admin.storeContactUpdate.useMutation({ onSuccess: () => { setEditing(null); refresh(); } });
  const storeToggle = trpc.admin.storeUpdate.useMutation({ onSuccess: refresh });
  const courierReview = trpc.admin.courierReview.useMutation({ onSuccess: () => { setSuspending(false); refresh(); } });
  const reviewModerate = trpc.admin.reviewModerate.useMutation({ onSuccess: () => { setModerating(null); refresh(); } });
  const [suspending, setSuspending] = useState(false);
  const [moderating, setModerating] = useState<{ review: Review; decision: "remove" | "restore" } | null>(null);

  const data = query.data;
  useEffect(() => {
    if (!data || !editing) return;
    const source = editing === "store" ? data.store : data.account;
    setName(source?.name ?? "");
    setPhone(source?.phone ?? "");
    setTouched(false);
    userUpdate.reset();
    storeUpdate.reset();
    // Only when the form opens: typing must not be overwritten by a refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const nameProblem = name.trim().length < 2 ? "Escreva o nome com pelo menos 2 letras." : undefined;
  const phoneProblem = phoneError(phone);
  const saving = userUpdate.isPending || storeUpdate.isPending;
  const save = () => {
    setTouched(true);
    if (nameProblem || phoneProblem || !data) return;
    const patch = { name: name.trim(), phone: phone.trim() || null };
    if (editing === "store" && data.store) storeUpdate.mutate({ storeId: data.store.id, ...patch });
    if (editing === "account") userUpdate.mutate({ userId: data.account.id, ...patch });
  };
  const saveError = (editing === "store" ? storeUpdate.error : userUpdate.error)?.message;

  const editForm = (
    <View style={{ gap: 10 }}>
      <Field label="NOME" value={name} onChangeText={setName} error={touched ? nameProblem : undefined} />
      <Field
        label="TELEFONE (OPCIONAL)"
        value={phone}
        onChangeText={(value: string) => setPhone(maskPhoneTyping(value))}
        keyboardType="phone-pad"
        error={touched ? phoneProblem : undefined}
      />
      {saveError ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{saveError}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <AdminChip label="Cancelar" onPress={() => setEditing(null)} disabled={saving} />
        <AdminChip label={saving ? "Salvando..." : "Salvar"} tone="selected" onPress={save} disabled={saving} />
      </View>
      <Text style={s.muted}>A mudança fica na Auditoria com o seu nome.</Text>
    </View>
  );

  const reviewRow = (review: Review, written: boolean) => {
    const who = written ? review.otherName ?? "loja removida" : review.otherName ?? "conta removida";
    const target = REVIEW_TARGET_LABELS[review.target] ?? review.target;
    const busy = reviewModerate.isPending && reviewModerate.variables?.reviewId === review.id;
    return (
      <View key={`${written ? "w" : "r"}-${review.id}`} style={{ gap: 6 }}>
        <Row
          icon={review.hidden ? "visibility-off" : "star-outline"}
          title={`${"★".repeat(review.rating)}${"☆".repeat(Math.max(0, 5 - review.rating))} · ${target} · Pedido #${review.orderId}`}
          subtitle={[
            review.comment?.trim() ? `"${review.comment.trim()}"` : "Sem comentário",
            written ? `Sobre ${who}` : `Por ${who}`,
            date(review.createdAt),
            review.hidden ? "Retirada" : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          right={<View />}
        />
        {moderating?.review.id === review.id ? (
          <ReasonPanel
            title={moderating.decision === "remove" ? "Retirar esta avaliação?" : "Devolver esta avaliação?"}
            body={
              moderating.decision === "remove"
                ? "Ela sai das listas e das médias para todos. O autor recebe um aviso com o motivo."
                : "Ela volta a aparecer nas listas e nas médias. O motivo fica só na Auditoria."
            }
            confirmLabel={moderating.decision === "remove" ? "Retirar" : "Devolver"}
            busy={busy}
            error={reviewModerate.error?.message}
            onCancel={() => setModerating(null)}
            onConfirm={(reason) => reviewModerate.mutate({ reviewId: review.id, decision: moderating.decision, reason })}
          />
        ) : (
          <View style={{ flexDirection: "row" }}>
            <AdminChip
              label={review.hidden ? "Devolver" : "Retirar"}
              tone={review.hidden ? "neutral" : "danger"}
              disabled={busy}
              onPress={() => {
                reviewModerate.reset();
                setModerating({ review, decision: review.hidden ? "restore" : "remove" });
              }}
            />
          </View>
        )}
      </View>
    );
  };

  const title = data ? accountDisplayName(data.account) : "Perfil";

  return (
    <AdminGate title="Perfil" loading={loading} allowed={allowed}>
      <Page title={title} eyebrow="PAINEL DO PEDIU · PERFIL" onBack={() => (router.canGoBack() ? router.back() : router.replace("/admin/users"))}>
        {!valid ? (
          <EmptyState icon="person-off" title="Conta não encontrada" body="Volte para Usuários e escolha uma conta." />
        ) : query.isLoading ? (
          <Text style={s.muted}>Carregando o perfil...</Text>
        ) : query.error || !data ? (
          <Card>
            <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{query.error?.message ?? "Não deu para abrir o perfil."}</Text>
            <AdminChip label="Tentar de novo" onPress={() => void query.refetch()} />
          </Card>
        ) : (
          <>
            <Card>
              <Text style={s.sectionTitle}>Conta #{data.account.id}</Text>
              <Text style={s.muted}>
                {data.account.roles.map((role) => ACCOUNT_ROLE_LABELS[role] ?? role).join(" · ")}. Não dá para entrar na conta de outra pessoa por aqui.
              </Text>
              {editing === "account" ? (
                editForm
              ) : (
                <>
                  <Line label="E-mail" value={data.account.email ?? "sem e-mail"} />
                  <Line label="Telefone" value={data.account.phone ?? "não informado"} />
                  <Line label="Cadastro" value={date(data.account.createdAt)} />
                  <Line label="Último acesso" value={date(data.account.lastSignedIn)} />
                  <View style={{ flexDirection: "row" }}>
                    <AdminChip label="Editar nome e telefone" onPress={() => setEditing("account")} />
                  </View>
                  <Text style={s.muted}>E-mail e senha ficam com a pessoa. Para senha nova, use o código na tela de Usuários.</Text>
                </>
              )}
            </Card>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="tablist">
              {TABS.map((item) => (
                <AdminChip key={item.key} label={item.label} tone={tab === item.key ? "selected" : "neutral"} onPress={() => setTab(item.key)} />
              ))}
            </View>

            {tab === "resumo" ? (
              <>
                <Card>
                  <Text style={s.sectionTitle}>Como cliente</Text>
                  <Line
                    label="Pedidos"
                    value={`${data.customer.orders.total} (${data.customer.orders.delivered} entregues, ${data.customer.orders.cancelled} cancelados)`}
                  />
                  <Line label="Gasto em pedidos entregues" value={formatBrl(data.customer.orders.spent)} />
                  <Line label="Último pedido" value={date(data.customer.orders.lastAt)} />
                  <Line label="Denúncias de avaliação feitas" value={String(data.customer.reportsMade)} />
                  {data.customer.fiado.length ? (
                    data.customer.fiado.map((account) => (
                      <Line
                        key={account.id}
                        label={`Fiado em ${account.storeName}`}
                        value={`${formatBrl(account.balance)} de ${formatBrl(account.creditLimit)} · ${FIADO_STATUS[account.status] ?? account.status}`}
                      />
                    ))
                  ) : (
                    <Line label="Fiado" value="nenhuma conta" />
                  )}
                  {data.customer.recentOrders.map((order) => (
                    <Row
                      key={order.id}
                      icon="receipt-long"
                      title={`Pedido #${order.id} · ${order.storeName}`}
                      subtitle={`${order.status} · ${formatBrl(order.total)} · ${date(order.createdAt)}`}
                      right={<View />}
                    />
                  ))}
                </Card>

                {data.store ? (
                  <Card>
                    <Text style={s.sectionTitle}>Loja</Text>
                    {editing === "store" ? (
                      editForm
                    ) : (
                      <>
                        <Line label="Nome" value={data.store.name} />
                        <Line label="Telefone" value={data.store.phone ?? "não informado"} />
                        <Line label="Endereço" value={data.store.address ?? "não informado"} />
                        <Line label={data.store.taxIdKind === "cpf" ? "CPF" : "CNPJ"} value={data.store.taxIdMasked ?? "não informado"} />
                        <Line label="Responsável" value={data.store.responsibleName ?? "não informado"} />
                        <Line
                          label="Situação"
                          value={`${STORE_APPROVAL[data.store.approvalStatus] ?? data.store.approvalStatus} · ${data.store.isOpen ? "aberta" : "fechada"}`}
                        />
                        <Line
                          label="Pedidos"
                          value={`${data.store.orders.total} (${data.store.orders.delivered} entregues, ${data.store.orders.cancelled} cancelados)`}
                        />
                        <Line label="Nota" value={formatRating(data.store.rating.average, data.store.rating.count)} />
                        {storeToggle.error ? <Text style={{ color: PEDIU.danger }}>{storeToggle.error.message}</Text> : null}
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                          <AdminChip label="Editar nome e telefone" onPress={() => setEditing("store")} />
                          <AdminChip
                            label={storeToggle.isPending ? "Salvando..." : data.store.isOpen ? "Fechar loja" : "Abrir loja"}
                            disabled={storeToggle.isPending}
                            onPress={() => storeToggle.mutate({ storeId: data.store!.id, isOpen: !data.store!.isOpen })}
                          />
                          <AdminChip label="Aprovar ou recusar em Lojas" onPress={() => router.push("/admin/stores")} />
                        </View>
                      </>
                    )}
                  </Card>
                ) : null}

                {data.courier ? (
                  <Card>
                    <Text style={s.sectionTitle}>Motoboy</Text>
                    <Line
                      label="Situação"
                      value={`${COURIER_STATUS[data.courier.status] ?? data.courier.status}${data.courier.statusReason ? ` · ${data.courier.statusReason}` : ""}`}
                    />
                    <Line
                      label="Veículo"
                      value={`${VEHICLE[data.courier.vehicleType] ?? data.courier.vehicleType}${data.courier.vehiclePlate ? ` · ${data.courier.vehiclePlate}` : ""}`}
                    />
                    <Line label="CPF" value={data.courier.cpfMasked ?? "não informado"} />
                    <Line label="CNH" value={data.courier.cnhMasked ?? "não informada"} />
                    <Line label="Entregas feitas" value={String(data.courier.deliveries)} />
                    <Line label="Ganhos registrados" value={formatBrl(data.courier.earnings)} />
                    <Line label="Nota" value={formatRating(data.courier.rating.average, data.courier.rating.count)} />
                    {suspending ? (
                      <ReasonPanel
                        title="Suspender este motoboy?"
                        body="Ele para de receber corridas até ser aprovado de novo em Entregadores. O motivo aparece para ele no app."
                        confirmLabel="Suspender"
                        busy={courierReview.isPending}
                        error={courierReview.error?.message}
                        onCancel={() => setSuspending(false)}
                        onConfirm={(reason) => courierReview.mutate({ profileId: data.courier!.id, status: "suspended", reason })}
                      />
                    ) : (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {data.courier.status === "approved" ? (
                          <AdminChip
                            label="Suspender"
                            tone="danger"
                            onPress={() => {
                              courierReview.reset();
                              setSuspending(true);
                            }}
                          />
                        ) : null}
                        <AdminChip label="Ver documentos em Entregadores" onPress={() => router.push("/admin/couriers")} />
                      </View>
                    )}
                  </Card>
                ) : null}
              </>
            ) : null}

            {tab === "avaliacoes" ? (
              <>
                {data.store ? (
                  <Card>
                    <Text style={s.sectionTitle}>Avaliações que a loja recebeu</Text>
                    <Text style={s.muted}>{formatRating(data.store.rating.average, data.store.rating.count)}</Text>
                    {data.store.reviewsReceived.length ? (
                      data.store.reviewsReceived.map((review) => reviewRow(review, false))
                    ) : (
                      <Text style={s.muted}>Nenhuma avaliação ainda.</Text>
                    )}
                  </Card>
                ) : null}
                {data.courier ? (
                  <Card>
                    <Text style={s.sectionTitle}>Avaliações que o motoboy recebeu</Text>
                    <Text style={s.muted}>{formatRating(data.courier.rating.average, data.courier.rating.count)}</Text>
                    {data.courier.reviewsReceived.length ? (
                      data.courier.reviewsReceived.map((review) => reviewRow(review, false))
                    ) : (
                      <Text style={s.muted}>Nenhuma avaliação ainda.</Text>
                    )}
                  </Card>
                ) : null}
                <Card>
                  <Text style={s.sectionTitle}>Avaliações que a pessoa escreveu</Text>
                  {data.customer.reviewsWritten.length ? (
                    data.customer.reviewsWritten.map((review) => reviewRow(review, true))
                  ) : (
                    <Text style={s.muted}>Nenhuma avaliação escrita.</Text>
                  )}
                </Card>
              </>
            ) : null}

            {tab === "chamados" ? (
              <Card>
                <Text style={s.sectionTitle}>Chamados de suporte</Text>
                <Text style={s.muted}>Toque num chamado para ler e responder na tela de Suporte.</Text>
                {data.tickets.length ? (
                  data.tickets.map((ticket) => (
                    <Row
                      key={ticket.id}
                      icon="support-agent"
                      title={`#${ticket.id} · ${ticket.subject}`}
                      subtitle={`${TICKET_LABELS[ticket.status] ?? ticket.status}${ticket.orderId ? ` · Pedido #${ticket.orderId}` : ""} · ${date(ticket.updatedAt)}`}
                      onPress={() => router.push({ pathname: "/admin/support", params: { ticket: String(ticket.id) } })}
                    />
                  ))
                ) : (
                  <Text style={s.muted}>Nenhum chamado aberto por esta conta.</Text>
                )}
              </Card>
            ) : null}

            {tab === "historico" ? (
              <Card>
                <Text style={s.sectionTitle}>O que a equipe fez nesta conta</Text>
                <Text style={s.muted}>Conta, loja, motoboy, avaliações e chamados. Os mais recentes primeiro.</Text>
                {data.history.length ? (
                  data.history.map((entry) => {
                    const view = describeAuditEntry(entry, entry.createdAt);
                    return <Row key={entry.id} icon="history" title={view.title} subtitle={view.detail} right={<View />} />;
                  })
                ) : (
                  <Text style={s.muted}>Nenhuma ação registrada.</Text>
                )}
              </Card>
            ) : null}
          </>
        )}
      </Page>
    </AdminGate>
  );
}
