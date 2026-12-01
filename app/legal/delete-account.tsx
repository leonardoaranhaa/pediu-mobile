import { router } from "expo-router";
import { useState } from "react";
import { Linking, Text } from "react-native";
import { LegalPageView, LegalSeeAlso } from "@/components/legal-page";
import { Card, OutlineButton, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import {
  ACCOUNT_DELETION_EMAIL_SUBJECT,
  ACCOUNT_DELETION_PAGE,
  LEGAL_CONTACT_EMAIL,
  LEGAL_EFFECTIVE_DATE,
  formatLegalDate,
} from "@/shared/legal";

const DELETION_EMAIL_BODY =
  "Olá, quero excluir minha conta do Pediu.\n\nNome:\nE-mail ou telefone da conta:\n";

// Public page (Google Play asks for an account deletion link outside the app),
// so it works without a session and only offers the in-app shortcut to people
// who are signed in.
export default function DeleteAccountInfoScreen() {
  const { isAuthenticated } = useAuth();
  const { theme } = useAppPreferences();
  const [mailError, setMailError] = useState(false);

  const writeEmail = () => {
    setMailError(false);
    const url = `mailto:${LEGAL_CONTACT_EMAIL}?subject=${encodeURIComponent(ACCOUNT_DELETION_EMAIL_SUBJECT)}&body=${encodeURIComponent(DELETION_EMAIL_BODY)}`;
    Linking.openURL(url).catch(() => setMailError(true));
  };

  return (
    <LegalPageView
      page={ACCOUNT_DELETION_PAGE}
      versionLine={`Atualizado em ${formatLegalDate(LEGAL_EFFECTIVE_DATE)}`}
      numbered={false}
    >
      <Card>
        <Text style={[s.sectionTitle, { color: theme.ink }]}>Pedir a exclusão</Text>
        {isAuthenticated ? (
          <OutlineButton title="Abrir minha conta" onPress={() => router.push("/account/profile" as never)} />
        ) : null}
        <PrimaryButton title="Pedir por e-mail" onPress={writeEmail} />
        <Text selectable style={[s.muted, { color: theme.muted }]}>
          E-mail: {LEGAL_CONTACT_EMAIL}
        </Text>
        {mailError ? (
          <Text style={[s.muted, { color: theme.primary, fontWeight: "700" }]}>
            Não abriu o app de e-mail. Escreva para {LEGAL_CONTACT_EMAIL} com o assunto &quot;{ACCOUNT_DELETION_EMAIL_SUBJECT}&quot;.
          </Text>
        ) : null}
      </Card>
      <LegalSeeAlso current="deleteAccount" />
    </LegalPageView>
  );
}
