import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { EmptyState } from "@/components/pediu/empty-state";
import { AdminChip, AdminGate, ReasonPanel } from "@/components/admin/admin-ui";
import { Card, Page, PEDIU, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";

const kindLabel: Record<string, string> = {
  restaurant: "Restaurante",
  market: "Mercado",
  service: "Serviço",
};

export default function AdminStoresPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const utils = trpc.useUtils();
  const [refusing, setRefusing] = useState<number | null>(null);
  const query = trpc.admin.stores.useQuery({ limit: 50, offset: 0 }, { enabled: allowed });
  const review = trpc.admin.storeReview.useMutation({
    onSuccess: async () => {
      setRefusing(null);
      await utils.admin.stores.invalidate();
      await utils.admin.audit.invalidate();
    },
  });
  const update = trpc.admin.storeUpdate.useMutation({
    onSuccess: async () => {
      await utils.admin.stores.invalidate();
      await utils.admin.overview.invalidate();
    },
  });

  return (
    <AdminGate title="Estabelecimentos" loading={loading} allowed={allowed}>
      <Page title="Estabelecimentos" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Lojas, Flash e tipo</Text>
          <Text style={s.muted}>
            Aprove ou recuse lojas, ligue o Flash e marque o tipo. Cada mudança fica na Auditoria.
          </Text>
        </Card>
        {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
        {query.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>Não foi possível carregar as lojas.</Text> : null}
        {!query.isLoading && !query.error && !(query.data?.length ?? 0) ? (
          <EmptyState icon="storefront" title="Nenhuma loja cadastrada" body="Quando lojistas concluírem o cadastro, as lojas aparecem aqui." />
        ) : null}
        {query.data?.map((store) => {
          const open = Boolean(store.isOpen);
          const flash = Boolean(store.flashEnabled);
          const busy = (update.isPending && update.variables?.storeId === store.id) || (review.isPending && review.variables?.storeId === store.id);
          return (
            <Card key={store.id}>
              <Text style={s.rowTitle}>{store.name}</Text>
              <Text style={s.muted}>
                #{store.id} · {kindLabel[store.kind] ?? store.kind} · taxa R$ {Number(store.deliveryFee).toFixed(2).replace(".", ",")}
                {flash ? ` · Flash ${store.flashEtaMaxMinutes} min` : ""}
                {store.approvalStatus === "pending"
                  ? " · Em análise"
                  : store.approvalStatus === "rejected"
                    ? " · Recusada"
                    : " · Aprovada"}
              </Text>

              <Text style={[s.label, { marginTop: 10 }]}>ANÁLISE</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {store.approvalStatus !== "approved" ? (
                  <AdminChip
                    label={store.approvalStatus === "rejected" ? "Aprovar novamente" : "Aprovar"}
                    tone="positive"
                    disabled={busy}
                    onPress={() => review.mutate({ storeId: store.id, decision: "approved" })}
                  />
                ) : null}
                {store.approvalStatus !== "rejected" && refusing !== store.id ? (
                  <AdminChip
                    label="Recusar loja"
                    tone="danger"
                    disabled={busy}
                    onPress={() => {
                      review.reset();
                      setRefusing(store.id);
                    }}
                  />
                ) : null}
              </View>
              {refusing === store.id ? (
                <ReasonPanel
                  title={`Recusar ${store.name}?`}
                  body="A loja some do app para os clientes agora. O lojista vê o motivo no painel da loja."
                  confirmLabel="Recusar loja"
                  busy={review.isPending}
                  error={review.error && review.variables?.storeId === store.id ? review.error.message : null}
                  onCancel={() => setRefusing(null)}
                  onConfirm={(reason) => review.mutate({ storeId: store.id, decision: "rejected", reason })}
                />
              ) : null}

              <Text style={[s.label, { marginTop: 10 }]}>FUNCIONAMENTO</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <AdminChip
                  label={open ? "Aberta" : "Fechada"}
                  accessibilityLabel={open ? "Loja aberta. Toque para fechar" : "Loja fechada. Toque para abrir"}
                  tone={open ? "positive" : "neutral"}
                  disabled={busy}
                  onPress={() => update.mutate({ storeId: store.id, isOpen: !open })}
                />
                <AdminChip
                  label={flash ? "Flash ligado" : "Flash desligado"}
                  accessibilityLabel={flash ? "Flash ligado. Toque para desligar" : "Flash desligado. Toque para ligar"}
                  tone={flash ? "accent" : "neutral"}
                  disabled={busy}
                  onPress={() => update.mutate({ storeId: store.id, flashEnabled: !flash })}
                />
              </View>

              <Text style={[s.label, { marginTop: 10 }]}>TIPO</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {(["restaurant", "market", "service"] as const).map((kind) => (
                  <AdminChip
                    key={kind}
                    label={kindLabel[kind]}
                    tone={store.kind === kind ? "selected" : "neutral"}
                    disabled={busy}
                    onPress={() => update.mutate({ storeId: store.id, kind })}
                  />
                ))}
              </View>
              {update.error && update.variables?.storeId === store.id ? (
                <Text style={{ color: PEDIU.danger, marginTop: 8 }}>{update.error.message}</Text>
              ) : null}
              {review.error && review.variables?.storeId === store.id && refusing !== store.id ? (
                <Text style={{ color: PEDIU.danger, marginTop: 8 }}>{review.error.message}</Text>
              ) : null}
            </Card>
          );
        })}
      </Page>
    </AdminGate>
  );
}
