import { useState } from "react";
import { Text, View } from "react-native";
import { AdminChip, AdminGate, AdminListState, ReasonPanel } from "@/components/admin/admin-ui";
import { DocumentPhotos, type DocumentPhoto } from "@/components/admin/document-photos";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { Card, Page, PEDIU, Row, s, ToggleRow } from "@/components/pediu-page";
import { courierDocumentGaps } from "@/shared/admin-review";
import {
  courierChecklistFor,
  courierIdentityAlerts,
  courierIdentityProblems,
  formatBrDate,
  formatCpf,
  LEGACY_COURIER_DOCUMENTS_DEADLINE,
  missingChecklistItems,
  plateLookupAlerts,
  plateLookupSummary,
  readPlateLookup,
  todayInBrazil,
  type CourierAlert,
} from "@/shared/courier-checks";

const statusLabels = {
  pending: "Em análise",
  approved: "Aprovado",
  rejected: "Recusado",
  suspended: "Suspenso",
} as const;
const vehicleLabels = {
  bike: "Bicicleta",
  moto: "Moto",
  car: "Carro",
} as const;

type Decision = {
  profileId: number;
  status: "rejected" | "suspended";
  correction?: boolean;
  name: string;
};

function AlertLine({ alert }: { alert: CourierAlert }) {
  return (
    <Text
      style={{
        color: alert.level === "danger" ? PEDIU.danger : PEDIU.coral,
        fontWeight: "700",
        lineHeight: 20,
      }}
    >
      {alert.level === "danger" ? "⚠ " : "• "}
      {alert.text}
    </Text>
  );
}

function DataLine({ label, value }: { label: string; value: string }) {
  return (
    <Text style={{ color: PEDIU.ink, lineHeight: 21 }}>
      <Text style={{ fontWeight: "800" }}>{label}: </Text>
      {value || "não informado"}
    </Text>
  );
}

export default function AdminCouriersPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [checked, setChecked] = useState<Record<number, string[]>>({});
  const couriers = trpc.admin.couriers.useQuery(
    { limit: 100, offset: 0 },
    { enabled: allowed },
  );
  const utils = trpc.useUtils();
  const refresh = async () => {
    await couriers.refetch();
    await utils.admin.overview.invalidate();
    await utils.admin.audit.invalidate();
  };
  const review = trpc.admin.courierReview.useMutation({
    onSuccess: async () => {
      setDeciding(null);
      await refresh();
    },
  });
  const plateLookup = trpc.admin.courierPlateLookup.useMutation({ onSuccess: refresh });
  const today = todayInBrazil();

  const toggleCheck = (profileId: number, id: string, value: boolean) =>
    setChecked((current) => {
      const list = current[profileId] ?? [];
      return {
        ...current,
        [profileId]: value ? [...new Set([...list, id])] : list.filter((item) => item !== id),
      };
    });

  return (
    <AdminGate title="Entregadores" loading={loading} allowed={allowed}>
      <Page title="Entregadores" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Cadastros para revisão</Text>
          <Text style={s.muted}>
            A aprovação libera o motoboy para receber corridas perto das lojas. Abra o cadastro, compare
            os dados com as fotos, leia o QR Code da CNH e do documento do veículo no app Vio, do
            governo, e marque cada item da conferência. Toque numa foto para vê-la grande.
          </Text>
          <AdminListState
            query={couriers}
            what="os cadastros de entregadores"
            empty={<Text style={s.muted}>Nenhum cadastro de entregador ainda.</Text>}
          />
          {couriers.data?.map((item) => {
            const p = item.profile;
            const name = item.user.name?.trim() || "Entregador";
            const gaps = courierDocumentGaps(p);
            const problems = p.cpf ? courierIdentityProblems(p, today) : [];
            const lookup = readPlateLookup(p.plateLookup);
            const alerts: CourierAlert[] = [
              ...problems.map((text) => ({ level: "danger" as const, text })),
              ...(item.duplicates.length
                ? [
                    {
                      level: "danger" as const,
                      text: `Outra conta de entregador usa o mesmo ${item.duplicates.join(", ")}.`,
                    },
                  ]
                : []),
              ...plateLookupAlerts(lookup),
              ...(p.cpf ? courierIdentityAlerts(p, today) : []),
            ];
            const busy = review.isPending && review.variables?.profileId === p.id;
            const decision = deciding?.profileId === p.id ? deciding : null;
            const expanded = openId === p.id;
            const ticks = checked[p.id] ?? [];
            const checklist = courierChecklistFor(p.vehicleType);
            const checklistDone = missingChecklistItems(p.vehicleType, ticks).length === 0;
            const approvable = p.status !== "approved" && !gaps.length && !problems.length;
            const photos: DocumentPhoto[] = [
              { label: "Foto da CNH", uri: p.documentPhoto },
              { label: "Documento do veículo", uri: p.vehicleDocumentPhoto },
              { label: "Foto do veículo", uri: p.vehiclePhoto },
              { label: "Selfie", uri: p.selfiePhoto },
            ].filter((photo): photo is DocumentPhoto => Boolean(photo.uri));
            return (
              <View
                key={p.id}
                style={{ gap: 8, borderTopWidth: 1, borderTopColor: PEDIU.line, paddingVertical: 13 }}
              >
                <Row
                  icon="two-wheeler"
                  title={name}
                  subtitle={`${vehicleLabels[p.vehicleType]}${p.vehiclePlate ? ` · ${p.vehiclePlate}` : ""} · CNH ${p.documentNumber ?? "não enviada"}`}
                  right={
                    <Text
                      style={{
                        color: p.status === "approved" ? PEDIU.green : PEDIU.coral,
                        fontWeight: "900",
                        fontSize: 12,
                      }}
                    >
                      {statusLabels[p.status]}
                    </Text>
                  }
                />
                {gaps.length ? (
                  <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>
                    Falta enviar: {gaps.join(", ")}.
                  </Text>
                ) : null}
                {alerts.length ? (
                  <View style={{ gap: 4 }} accessibilityLabel="Alertas do cadastro">
                    {alerts.map((alert, index) => (
                      <AlertLine key={index} alert={alert} />
                    ))}
                  </View>
                ) : null}
                {p.statusReason && p.status !== "approved" ? (
                  <Text style={s.muted}>
                    {p.correctionRequestedAt ? "Correção pedida" : "Motivo informado"}: {p.statusReason}
                  </Text>
                ) : null}
                <AdminChip
                  label={expanded ? "Fechar cadastro" : "Conferir cadastro"}
                  onPress={() => setOpenId(expanded ? null : p.id)}
                />
                {expanded ? (
                  <View style={{ gap: 8 }}>
                    <DataLine label="CPF" value={formatCpf(p.cpf)} />
                    <DataLine label="Nascimento" value={formatBrDate(p.birthDate)} />
                    <DataLine label="CNH" value={p.documentNumber ?? ""} />
                    <DataLine label="Categoria" value={p.cnhCategory ?? ""} />
                    <DataLine label="Validade da CNH" value={formatBrDate(p.cnhExpiresAt)} />
                    <DataLine label="1ª habilitação" value={formatBrDate(p.cnhFirstLicenseAt)} />
                    <DataLine label="EAR" value={p.cnhEar == null ? "" : p.cnhEar ? "Sim" : "Não"} />
                    {p.vehicleType !== "bike" ? (
                      <>
                        <DataLine label="Placa" value={p.vehiclePlate ?? ""} />
                        <DataLine label="RENAVAM" value={p.renavam ?? ""} />
                        <DataLine
                          label="Licenciamento"
                          value={p.vehicleLicenseYear ? String(p.vehicleLicenseYear) : ""}
                        />
                        <DataLine label="Dono do veículo" value={p.vehicleOwnerName || "O próprio entregador"} />
                        <Text style={s.muted}>{plateLookupSummary(lookup)}</Text>
                        <AdminChip
                          label={
                            plateLookup.isPending && plateLookup.variables?.profileId === p.id
                              ? "Consultando..."
                              : "Consultar placa de novo"
                          }
                          disabled={plateLookup.isPending}
                          onPress={() => plateLookup.mutate({ profileId: p.id })}
                        />
                        {plateLookup.error && plateLookup.variables?.profileId === p.id ? (
                          <Text style={{ color: PEDIU.danger }}>{plateLookup.error.message}</Text>
                        ) : null}
                      </>
                    ) : null}
                    <DocumentPhotos owner={name} photos={photos} />
                    {approvable ? (
                      <View style={{ gap: 4 }}>
                        <Text style={s.label}>CONFERÊNCIA ANTES DE APROVAR</Text>
                        {checklist.map((check) => (
                          <ToggleRow
                            key={check.id}
                            icon="fact-check"
                            title={check.label}
                            value={ticks.includes(check.id)}
                            onChange={(value) => toggleCheck(p.id, check.id, value)}
                          />
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {decision ? (
                  <ReasonPanel
                    title={
                      decision.status === "suspended"
                        ? `Suspender ${name}?`
                        : decision.correction
                          ? `Pedir correção a ${name}?`
                          : `Recusar o cadastro de ${name}?`
                    }
                    body={
                      decision.status === "suspended"
                        ? "Ele fica offline agora e para de receber corridas. O motivo aparece na Central do entregador."
                        : decision.correction
                          ? "O formulário volta para o entregador corrigir e enviar de novo. Diga o que corrigir, por exemplo: a foto da CNH está cortada."
                          : "O cadastro não é aprovado. O motivo aparece na Central do entregador."
                    }
                    confirmLabel={
                      decision.status === "suspended"
                        ? "Suspender"
                        : decision.correction
                          ? "Pedir correção"
                          : "Recusar cadastro"
                    }
                    busy={busy}
                    error={review.error && review.variables?.profileId === p.id ? review.error.message : null}
                    onCancel={() => setDeciding(null)}
                    onConfirm={(reason) =>
                      review.mutate({
                        profileId: p.id,
                        status: decision.status,
                        reason,
                        ...(decision.correction ? { correction: true } : {}),
                      })
                    }
                  />
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {approvable ? (
                      <AdminChip
                        label={
                          busy
                            ? "Salvando..."
                            : !checklistDone
                              ? "Aprovar (marque a conferência)"
                              : p.status === "pending"
                                ? "Aprovar"
                                : "Aprovar novamente"
                        }
                        tone="positive"
                        disabled={review.isPending || !checklistDone}
                        onPress={() => {
                          review.reset();
                          review.mutate({ profileId: p.id, status: "approved", checklist: ticks });
                        }}
                      />
                    ) : null}
                    {p.status === "pending" ? (
                      <AdminChip
                        label="Pedir correção"
                        disabled={review.isPending}
                        onPress={() => {
                          review.reset();
                          setDeciding({ profileId: p.id, status: "rejected", correction: true, name });
                        }}
                      />
                    ) : null}
                    {p.status === "pending" ? (
                      <AdminChip
                        label="Recusar cadastro"
                        tone="danger"
                        disabled={review.isPending}
                        onPress={() => {
                          review.reset();
                          setDeciding({ profileId: p.id, status: "rejected", name });
                        }}
                      />
                    ) : null}
                    {p.status === "approved" ? (
                      <AdminChip
                        label="Suspender perfil"
                        tone="danger"
                        disabled={review.isPending}
                        onPress={() => {
                          review.reset();
                          setDeciding({ profileId: p.id, status: "suspended", name });
                        }}
                      />
                    ) : null}
                  </View>
                )}
                {p.status !== "approved" && !approvable ? (
                  <Text style={s.muted}>
                    Não dá para aprovar até o entregador enviar o que falta ou corrigir os dados. Use Pedir correção.
                  </Text>
                ) : null}
                {p.status === "approved" && !p.cpf ? (
                  <Text style={s.muted}>
                    Aprovado antes da conferência nova. Ele precisa enviar os dados novos até{" "}
                    {formatBrDate(LEGACY_COURIER_DOCUMENTS_DEADLINE)} para continuar recebendo corridas.
                  </Text>
                ) : null}
                {review.error && review.variables?.profileId === p.id && !decision ? (
                  <Text style={{ color: PEDIU.danger }}>{review.error.message}</Text>
                ) : null}
              </View>
            );
          })}
        </Card>
        <Text style={s.muted}>
          A aprovação é uma decisão da equipe do Pediu. Cobrança automática e repasse ainda dependem da abertura do CNPJ.
        </Text>
      </Page>
    </AdminGate>
  );
}
