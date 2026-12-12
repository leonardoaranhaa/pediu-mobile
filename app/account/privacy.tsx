import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Platform, Share, Text, View } from "react-native";
import { DeleteAccount } from "@/components/delete-account";
import { LegalLinkRow } from "@/components/legal-page";
import { Page, Card, OutlineButton, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { confirmAction } from "@/lib/confirm";
import { dataExportFileName, dataExportFileText, dataExportSummary } from "@/lib/data-export";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";
import {
  CONSENT_VERSION,
  LEGAL_CONSENT_KINDS,
  LEGAL_DOCUMENTS,
  LEGAL_ROUTES,
  legalVersionLine,
  type LegalConsentKind,
} from "@/shared/legal";

const DOCUMENT_ICONS = { terms: "description", privacy: "privacy-tip" } as const;
const CONSENT_TITLES: Record<LegalConsentKind, string> = {
  terms: "Termos de uso",
  privacy: "Política de privacidade (LGPD)",
};

/** Saves the export as a file on the web; on phones, opens the share sheet (Drive, e-mail...). */
async function saveExport(fileName: string, text: string): Promise<"saved" | "shared" | "dismissed"> {
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "saved";
  }
  const result = await Share.share({ title: fileName, message: text });
  return result.action === Share.dismissedAction ? "dismissed" : "shared";
}

export default function PrivacyScreen() {
  const { isAuthenticated } = useAuth();
  const { theme } = useAppPreferences();
  const consents = trpc.pediu.experience.privacy.mine.useQuery(undefined, { enabled: isAuthenticated });
  const exportData = trpc.pediu.experience.privacy.export.useQuery(undefined, { enabled: false });
  const accept = trpc.pediu.experience.privacy.accept.useMutation({ onSuccess: () => void consents.refetch() });
  const requestDeletion = trpc.pediu.experience.privacy.requestDeletion.useMutation();
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const hasConsent = (kind: LegalConsentKind) => consents.data?.some((item) => item.kind === kind && item.version === CONSENT_VERSION);
  const titleStyle = [s.sectionTitle, { color: theme.ink }];
  const mutedStyle = [s.muted, { color: theme.muted }];

  if (!isAuthenticated) {
    return (
      <Page title="Segurança e privacidade" eyebrow="SUA CONTA" back>
        <Card>
          <Text style={titleStyle}>Termos e privacidade</Text>
          <Text style={mutedStyle}>Leia as regras do Pediu e como cuidamos dos seus dados.</Text>
          {LEGAL_CONSENT_KINDS.map((kind) => (
            <LegalLinkRow
              key={kind}
              icon={DOCUMENT_ICONS[kind]}
              title={LEGAL_DOCUMENTS[kind].title}
              subtitle={legalVersionLine(LEGAL_DOCUMENTS[kind])}
              route={LEGAL_ROUTES[kind]}
            />
          ))}
          <LegalLinkRow icon="person-remove" title="Como excluir uma conta" subtitle="Pelo app ou por e-mail" route={LEGAL_ROUTES.deleteAccount} />
        </Card>
        <Card>
          <Text style={titleStyle}>Entre para gerenciar seus consentimentos</Text>
          <Text style={mutedStyle}>Os controles de privacidade são vinculados à sua sessão.</Text>
        </Card>
      </Page>
    );
  }

  return <Page title="Segurança e privacidade" eyebrow="SUA CONTA" back>
    <Card><Text style={titleStyle}>Dados e privacidade</Text><Text style={mutedStyle}>Consulte e atualize consentimentos, veja e baixe os seus dados e exclua a sua conta.</Text></Card>
    <Card>
      <Text style={titleStyle}>Consentimentos</Text>
      <Text style={mutedStyle}>Toque em um item para ler o texto completo.</Text>
      {LEGAL_CONSENT_KINDS.map((kind) => {
        const accepted = hasConsent(kind);
        const status = accepted ? "Aceito" : "Pendente";
        const versionLine = legalVersionLine(LEGAL_DOCUMENTS[kind]);
        return (
          <View key={kind} style={{ gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: theme.line }}>
            <LegalLinkRow
              icon={DOCUMENT_ICONS[kind]}
              title={CONSENT_TITLES[kind]}
              subtitle={versionLine}
              route={LEGAL_ROUTES[kind]}
              accessibilityLabel={`Ler ${CONSENT_TITLES[kind]}. ${status}. ${versionLine}`}
              // Under the title, not beside it: with large text the status on the
              // right left the title one letter per line (R2-14).
              status={
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                  <MaterialIcons name={accepted ? "check-circle" : "schedule"} size={16} color={accepted ? theme.success : theme.muted} />
                  <Text style={{ color: accepted ? theme.ink : theme.muted, fontWeight: "900", fontSize: 12 }}>{status}</Text>
                </View>
              }
            />
            {!accepted ? <PrimaryButton title={`Aceitar versão ${CONSENT_VERSION}`} onPress={() => accept.mutate({ kind, version: CONSENT_VERSION })} disabled={accept.isPending} /> : null}
          </View>
        );
      })}
      {accept.error ? <Text style={{ color: theme.primary, fontSize: 12 }}>{accept.error.message}</Text> : null}
    </Card>
    <Card>
      <Text style={titleStyle}>Exportar meus dados</Text>
      <Text style={mutedStyle}>Mostra um resumo do que o Pediu guarda sobre você e gera um arquivo com tudo: perfil (com telefone), endereços, pedidos, avisos, consentimentos, chamados e suas mensagens, mensagens dos pedidos, formas de pagamento, preferências de notificação, pontos e histórico do Clube, cupons usados e avaliações. Para entregadores, também CNH, placa, veículo, chave PIX, área, horários e as fotos dos documentos.</Text>
      <PrimaryButton title={exportData.isFetching ? "Preparando..." : exportData.data ? "Atualizar resumo" : "Ver meus dados"} onPress={() => { setExportNotice(null); void exportData.refetch(); }} disabled={exportData.isFetching} />
      {exportData.error ? <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>{userFacingError(exportData.error)}</Text> : null}
      {exportData.data ? <View style={{ gap: 6 }}>
        {dataExportSummary(exportData.data).map((line) => (
          <View key={line.label} style={{ flexDirection: "row", gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.line }}>
            <Text style={[s.muted, { flex: 1, color: theme.muted }]}>{line.label}</Text>
            <Text selectable style={{ flex: 1, color: theme.ink, fontWeight: "800", textAlign: "right" }}>{line.value}</Text>
          </View>
        ))}
        <OutlineButton
          title={Platform.OS === "web" ? "Baixar arquivo (JSON)" : "Salvar ou enviar arquivo"}
          onPress={() => {
            const data = exportData.data;
            if (!data) return;
            const fileName = dataExportFileName(data.exportedAt);
            saveExport(fileName, dataExportFileText(data))
              .then((result) => setExportNotice(result === "saved" ? `Arquivo ${fileName} baixado.` : result === "shared" ? "Arquivo enviado." : null))
              .catch(() => setExportNotice("Não foi possível gerar o arquivo agora. Tente de novo."));
          }}
        />
        {exportNotice ? <Text accessibilityLiveRegion="polite" style={{ color: theme.ink, fontSize: 13, fontWeight: "700" }}>{exportNotice}</Text> : null}
      </View> : null}
    </Card>
    <Card>
      <Text style={titleStyle}>Excluir sua conta</Text>
      <Text style={mutedStyle}>Pelo app a exclusão é na hora: toque em Excluir minha conta e confirme com a sua senha. É o mesmo botão do Perfil.</Text>
      <DeleteAccount />
      <Text style={[titleStyle, { fontSize: 15 }]}>Prefere que a equipe exclua?</Text>
      <Text style={mutedStyle}>A exclusão assistida abre um chamado. A equipe analisa o que precisa ficar guardado por lei (como notas e pagamentos) e responde no chamado.</Text>
      <OutlineButton
        title={requestDeletion.isPending ? "Pedindo..." : "Pedir exclusão assistida"}
        disabled={requestDeletion.isPending || !!requestDeletion.data}
        onPress={() =>
          void confirmAction({
            title: "Pedir exclusão assistida?",
            message: "Abrimos um chamado para a equipe do Pediu. Sua conta continua ativa até a equipe responder.",
            confirmText: "Pedir",
            cancelText: "Voltar",
          }).then((confirmed) => {
            if (confirmed) requestDeletion.mutate();
          })
        }
      />
      {requestDeletion.data ? <Text accessibilityLiveRegion="polite" style={{ color: theme.ink, fontSize: 13, fontWeight: "700" }}>Pedido registrado no chamado #{requestDeletion.data.ticketId}. A resposta aparece em Ajuda › Falar com suporte.</Text> : null}
      {requestDeletion.error ? <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>{userFacingError(requestDeletion.error)}</Text> : null}
      <LegalLinkRow icon="person-remove" title="Como excluir sua conta" subtitle="O que é apagado e o que fica guardado" route={LEGAL_ROUTES.deleteAccount} />
    </Card>
  </Page>;
}
