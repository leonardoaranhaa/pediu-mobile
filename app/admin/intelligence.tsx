import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { AdminGate } from "@/components/admin/admin-ui";
import { Card, Field, OutlineButton, Page, PEDIU, PrimaryButton, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { formatBrl } from "@/shared/admin-audit";
import {
  CREDIT_PRICE_ERROR,
  DAILY_CAP_ERROR,
  parseCreditPrice,
  parseDailyCap,
} from "@/shared/admin-review";

const QUALITY_LABEL: Record<string, string> = { low: "baixa", medium: "média", high: "alta" };

type Form = {
  textModel: string;
  imageModel: string;
  speechModel: string;
  creditPrice: string;
  dailyCap: string;
};
type Errors = Partial<Record<keyof Form, string>>;

function validate(form: Form): Errors {
  const errors: Errors = {};
  const model = "Informe o nome do modelo (pelo menos 2 letras).";
  if (form.textModel.trim().length < 2) errors.textModel = model;
  if (form.imageModel.trim().length < 2) errors.imageModel = model;
  if (form.speechModel.trim().length < 2) errors.speechModel = model;
  if (!parseCreditPrice(form.creditPrice)) errors.creditPrice = CREDIT_PRICE_ERROR;
  if (parseDailyCap(form.dailyCap) === null) errors.dailyCap = DAILY_CAP_ERROR;
  return errors;
}

export default function AdminIntelligencePage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const status = trpc.admin.intelligence.useQuery(undefined, { enabled: allowed });
  const usage = trpc.admin.aiUsageByStore.useQuery(undefined, { enabled: allowed });
  const review = trpc.admin.adsReview.useQuery(undefined, { enabled: allowed });
  const resolve = trpc.admin.adResolve.useMutation({
    onSuccess: () => void review.refetch(),
  });
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState(false);
  const update = trpc.admin.intelligenceUpdate.useMutation({
    onSuccess: () => {
      setSaved(true);
      void status.refetch();
    },
  });

  const data = status.data;
  // The fields start with what is saved, so the admin edits real values.
  useEffect(() => {
    if (!data || form) return;
    setForm({
      textModel: data.textModel,
      imageModel: data.imageModel,
      speechModel: data.speechModel,
      creditPrice: Number(data.creditPrice).toFixed(2).replace(".", ","),
      dailyCap: String(data.dailyCap),
    });
  }, [data, form]);

  const change = (key: keyof Form) => (value: string) => {
    setSaved(false);
    setErrors((current) => ({ ...current, [key]: undefined }));
    setForm((current) => (current ? { ...current, [key]: value } : current));
  };

  const save = () => {
    if (!form || !data) return;
    const found = validate(form);
    setErrors(found);
    setSaved(false);
    if (Object.keys(found).length) return;
    update.mutate({
      textModel: form.textModel.trim(),
      imageModel: form.imageModel.trim(),
      imageQuality: (["low", "medium", "high"] as const).find((value) => value === data.imageQuality) ?? "medium",
      speechModel: form.speechModel.trim(),
      creditPrice: parseCreditPrice(form.creditPrice)!,
      dailyCap: parseDailyCap(form.dailyCap)!,
    });
  };

  return (
    <AdminGate title="Inteligência e créditos" loading={loading} allowed={allowed}>
      <Page title="Inteligência e créditos" eyebrow="PAINEL DO PEDIU" back>
        <Card>
          <Text style={s.sectionTitle}>O que está ligado</Text>
          <Text style={s.body}>Inteligência artificial: {data?.ai ?? "carregando"}</Text>
          <Text style={s.body}>PIX dos créditos: {data?.payments ?? "carregando"}</Text>
          {data ? (
            <Text style={s.muted}>
              Texto {data.textModel}. Imagem {data.imageModel}, qualidade {QUALITY_LABEL[data.imageQuality] ?? data.imageQuality}. Voz {data.speechModel}. Cada crédito custa {formatBrl(data.creditPrice)}. Limite de {data.dailyCap} anúncios por loja a cada 24 horas.
            </Text>
          ) : null}
        </Card>
        <Card>
          <Text style={s.sectionTitle}>Ajustar modelos e preço</Text>
          <Text style={s.muted}>A chave não aparece aqui. Dá para ajustar o modelo, o preço do crédito e o limite do dia.</Text>
          {form ? (
            <>
              <Field label="Modelo de texto" value={form.textModel} onChangeText={change("textModel")} autoCapitalize="none" error={errors.textModel} />
              <Field label="Modelo de imagem" value={form.imageModel} onChangeText={change("imageModel")} autoCapitalize="none" error={errors.imageModel} />
              <Field label="Modelo de voz" value={form.speechModel} onChangeText={change("speechModel")} autoCapitalize="none" error={errors.speechModel} />
              <Field
                label="Preço de 1 crédito em reais"
                value={form.creditPrice}
                onChangeText={change("creditPrice")}
                placeholder="Ex.: 0,50"
                keyboardType="decimal-pad"
                error={errors.creditPrice}
              />
              <Field
                label="Limite diário de anúncios por loja"
                value={form.dailyCap}
                onChangeText={change("dailyCap")}
                placeholder="Ex.: 40"
                keyboardType="number-pad"
                error={errors.dailyCap}
              />
            </>
          ) : (
            <Text style={s.muted}>Carregando a configuração atual…</Text>
          )}
          {update.error ? (
            <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontWeight: "700" }}>
              {update.error.message}
            </Text>
          ) : null}
          {saved ? (
            <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.green, fontWeight: "800" }}>
              Salvo. A nova configuração já vale.
            </Text>
          ) : null}
          <PrimaryButton
            title={update.isPending ? "Salvando..." : "Salvar"}
            disabled={!form || update.isPending}
            onPress={save}
          />
        </Card>
        <Card>
          <Text style={s.sectionTitle}>Uso de IA por loja (30 dias)</Text>
          {usage.isLoading ? <Text style={s.muted}>Carregando…</Text> : null}
          {usage.error ? <Text style={{ color: PEDIU.danger }}>Não foi possível carregar o uso de IA.</Text> : null}
          {!usage.isLoading && !usage.error && !(usage.data?.length ?? 0) ? (
            <Text style={s.muted}>Nenhuma loja usou IA nos últimos 30 dias.</Text>
          ) : null}
          {usage.data?.map((row) => (
            <Row
              key={row.storeId}
              icon="auto-awesome"
              title={row.storeName ?? `Loja #${row.storeId}`}
              subtitle={`${row.requests} uso(s) · ${row.images} imagem(ns) · custo ${formatBrl(row.costBrl)}`}
              right={<View />}
            />
          ))}
        </Card>
        <Card>
          <Text style={s.sectionTitle}>Anúncios em análise</Text>
          {(review.data ?? []).length === 0 ? <Text style={s.muted}>Nenhum anúncio esperando.</Text> : null}
          {(review.data ?? []).map((ad) => (
            <Card key={ad.id}>
              <Text style={s.sectionTitle}>{ad.headline}</Text>
              <Text style={s.muted}>{ad.moderationNote || "Aguardando decisão."}</Text>
              <PrimaryButton title="Publicar" onPress={() => resolve.mutate({ adId: ad.id, storeId: ad.storeId, decision: "publish" })} />
              <OutlineButton title="Tirar do ar" onPress={() => resolve.mutate({ adId: ad.id, storeId: ad.storeId, decision: "archive" })} />
            </Card>
          ))}
        </Card>
      </Page>
    </AdminGate>
  );
}
