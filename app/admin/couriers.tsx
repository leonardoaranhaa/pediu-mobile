import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { AdminChip, AdminGate, ReasonPanel } from "@/components/admin/admin-ui";
import { DocumentPhotos, type DocumentPhoto } from "@/components/admin/document-photos";
import { useAuth } from "@/hooks/use-auth";
import { confirmAction } from "@/lib/confirm";
import { trpc } from "@/lib/trpc";
import { Card, Page, PEDIU, Row, s } from "@/components/pediu-page";
import { courierDocumentGaps } from "@/shared/admin-review";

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

type Decision = { profileId: number; status: "rejected" | "suspended"; name: string };

export default function AdminCouriersPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const couriers = trpc.admin.couriers.useQuery(
    { limit: 100, offset: 0 },
    { enabled: allowed },
  );
  const utils = trpc.useUtils();
  const review = trpc.admin.courierReview.useMutation({
    onSuccess: async () => {
      setDeciding(null);
      await couriers.refetch();
      await utils.admin.overview.invalidate();
      await utils.admin.audit.invalidate();
    },
  });

  const approve = async (profileId: number, name: string, gaps: string[]) => {
    review.reset();
    if (!gaps.length) {
      review.mutate({ profileId, status: "approved" });
      return;
    }
    const confirmed = await confirmAction({
      title: `Aprovar ${name} sem documentos?`,
      message: `Falta: ${gaps.join(", ")}. Sem conferir a CNH e a foto, o Pediu não sabe quem vai buscar os pedidos. Prefira pedir o envio antes.`,
      confirmText: "Aprovar sem documentos",
      cancelText: "Voltar",
      destructive: true,
    });
    if (confirmed) review.mutate({ profileId, status: "approved", allowMissingDocuments: true });
  };

  return (
    <AdminGate title="Entregadores" loading={loading} allowed={allowed}>
      <Page title="Entregadores" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Cadastros para revisão</Text>
          <Text style={s.muted}>
            A aprovação libera o motoboy para receber corridas perto das lojas. Confira a CNH, o veículo e a foto antes de aprovar: toque numa foto para vê-la em tamanho grande.
          </Text>
          {couriers.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
          {!couriers.isLoading && !couriers.data?.length ? (
            <Text style={s.muted}>Nenhum cadastro encontrado.</Text>
          ) : null}
          {couriers.data?.map((item) => {
            const name = item.user.name?.trim() || "Entregador";
            const gaps = courierDocumentGaps(item.profile);
            const busy = review.isPending && review.variables?.profileId === item.profile.id;
            const open = deciding?.profileId === item.profile.id ? deciding : null;
            return (
              <View
                key={item.profile.id}
                style={{
                  gap: 8,
                  borderTopWidth: 1,
                  borderTopColor: PEDIU.line,
                  paddingVertical: 13,
                }}
              >
                <Row
                  icon="two-wheeler"
                  title={name}
                  subtitle={`${vehicleLabels[item.profile.vehicleType]}${item.profile.vehiclePlate ? ` · ${item.profile.vehiclePlate}` : ""} · CNH ${item.profile.documentNumber ?? "não enviada"}`}
                  right={
                    <Text
                      style={{
                        color: item.profile.status === "approved" ? PEDIU.green : PEDIU.coral,
                        fontWeight: "900",
                        fontSize: 12,
                      }}
                    >
                      {statusLabels[item.profile.status]}
                    </Text>
                  }
                />
                <DocumentPhotos
                  owner={name}
                  photos={[
                    { label: "Foto da CNH", uri: item.profile.documentPhoto },
                    { label: "Foto do veículo", uri: item.profile.vehiclePhoto },
                    { label: "Selfie", uri: item.profile.selfiePhoto },
                  ].filter((photo): photo is DocumentPhoto => Boolean(photo.uri))}
                />
                {gaps.length ? (
                  <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>
                    Documentos que faltam: {gaps.join(", ")}.
                  </Text>
                ) : (
                  <Text style={s.muted}>Documentos enviados.</Text>
                )}
                {item.profile.statusReason && item.profile.status !== "approved" ? (
                  <Text style={s.muted}>Motivo informado: {item.profile.statusReason}</Text>
                ) : null}
                {open ? (
                  <ReasonPanel
                    title={open.status === "suspended" ? `Suspender ${name}?` : `Recusar o cadastro de ${name}?`}
                    body={
                      open.status === "suspended"
                        ? "Ele fica offline agora e para de receber corridas. O motivo aparece na Central do entregador."
                        : "O cadastro não é aprovado. O motivo aparece na Central do entregador."
                    }
                    confirmLabel={open.status === "suspended" ? "Suspender" : "Recusar cadastro"}
                    busy={busy}
                    error={review.error && review.variables?.profileId === item.profile.id ? review.error.message : null}
                    onCancel={() => setDeciding(null)}
                    onConfirm={(reason) =>
                      review.mutate({ profileId: item.profile.id, status: open.status, reason })
                    }
                  />
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {item.profile.status !== "approved" ? (
                      <AdminChip
                        label={busy ? "Salvando..." : item.profile.status === "pending" ? "Aprovar" : "Aprovar novamente"}
                        tone="positive"
                        disabled={review.isPending}
                        onPress={() => void approve(item.profile.id, name, gaps)}
                      />
                    ) : null}
                    {item.profile.status === "pending" ? (
                      <AdminChip
                        label="Recusar cadastro"
                        tone="danger"
                        disabled={review.isPending}
                        onPress={() => {
                          review.reset();
                          setDeciding({ profileId: item.profile.id, status: "rejected", name });
                        }}
                      />
                    ) : null}
                    {item.profile.status === "approved" ? (
                      <AdminChip
                        label="Suspender perfil"
                        tone="danger"
                        disabled={review.isPending}
                        onPress={() => {
                          review.reset();
                          setDeciding({ profileId: item.profile.id, status: "suspended", name });
                        }}
                      />
                    ) : null}
                  </View>
                )}
                {review.error && review.variables?.profileId === item.profile.id && !open ? (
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
