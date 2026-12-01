import { MaterialIcons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { LegalLinkRow } from "@/components/legal-page";
import { Page, Card, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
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

export default function PrivacyScreen() {
  const { isAuthenticated } = useAuth();
  const { theme } = useAppPreferences();
  const consents = trpc.pediu.experience.privacy.mine.useQuery(undefined, { enabled: isAuthenticated });
  const exportData = trpc.pediu.experience.privacy.export.useQuery(undefined, { enabled: false });
  const accept = trpc.pediu.experience.privacy.accept.useMutation({ onSuccess: () => void consents.refetch() });
  const requestDeletion = trpc.pediu.experience.privacy.requestDeletion.useMutation();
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
    <Card><Text style={titleStyle}>Dados e privacidade</Text><Text style={mutedStyle}>Consulte e atualize consentimentos, exporte um resumo dos seus dados e solicite exclusão assistida sem apagar registros financeiros automaticamente.</Text></Card>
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
              right={
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <MaterialIcons name={accepted ? "check-circle" : "schedule"} size={16} color={accepted ? theme.primary : theme.muted} />
                  <Text style={{ color: accepted ? theme.ink : theme.muted, fontWeight: "900", fontSize: 12 }}>{status}</Text>
                  <MaterialIcons name="chevron-right" size={21} color={theme.muted} />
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
      <Text style={mutedStyle}>Gera um resumo estruturado do perfil, endereços, pedidos, avisos, consentimentos e chamados da sua conta.</Text>
      <PrimaryButton title={exportData.isFetching ? "Preparando..." : "Consultar exportação"} onPress={() => void exportData.refetch()} disabled={exportData.isFetching} />
      {exportData.error ? <Text style={{ color: theme.primary, fontSize: 12 }}>{exportData.error.message}</Text> : null}
      {exportData.data ? <Text selectable style={{ color: theme.ink, fontSize: 11, lineHeight: 16 }}>{JSON.stringify(exportData.data, null, 2)}</Text> : null}
    </Card>
    <Card>
      <Text style={titleStyle}>Exclusão assistida</Text>
      <Text style={mutedStyle}>A solicitação cria um chamado para análise. Retenções legais e financeiras serão avaliadas antes de qualquer exclusão.</Text>
      <PrimaryButton title={requestDeletion.isPending ? "Solicitando..." : "Solicitar exclusão"} onPress={() => requestDeletion.mutate()} disabled={requestDeletion.isPending} />
      {requestDeletion.data ? <Text style={{ color: theme.primary, fontSize: 12 }}>Solicitação registrada no chamado #{requestDeletion.data.ticketId}.</Text> : null}
      {requestDeletion.error ? <Text style={{ color: theme.primary, fontSize: 12 }}>{requestDeletion.error.message}</Text> : null}
      <LegalLinkRow icon="person-remove" title="Como excluir sua conta" subtitle="O que é apagado e o que fica guardado" route={LEGAL_ROUTES.deleteAccount} />
    </Card>
  </Page>;
}
