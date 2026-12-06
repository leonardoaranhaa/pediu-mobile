import { useState } from "react";
import { Linking, Text } from "react-native";
import { OutlineButton, PrimaryButton, s } from "@/components/pediu-page";
import { useAppPreferences } from "@/lib/app-preferences";
import { LEGAL_CONTACT_EMAIL } from "@/shared/legal";

/**
 * The support e-mail, which works without an account or a session: for
 * people who cannot sign in (forgot the password) or have no account yet.
 */
export function SupportEmailContact({
  subject,
  body,
  primary = false,
}: {
  subject: string;
  body: string;
  /** Draw the button as the main action of the card. */
  primary?: boolean;
}) {
  const { theme } = useAppPreferences();
  const [mailError, setMailError] = useState(false);
  const write = () => {
    setMailError(false);
    const url = `mailto:${LEGAL_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(url).catch(() => setMailError(true));
  };
  const Button = primary ? PrimaryButton : OutlineButton;
  return (
    <>
      <Button title="Escrever para o suporte" onPress={write} />
      <Text selectable style={[s.muted, { color: theme.muted }]}>
        E-mail do suporte: {LEGAL_CONTACT_EMAIL}
      </Text>
      {mailError ? (
        <Text accessibilityLiveRegion="polite" style={[s.muted, { color: theme.ink, fontWeight: "700" }]}>
          Não abriu o app de e-mail. Escreva para {LEGAL_CONTACT_EMAIL} com o assunto &quot;{subject}&quot;.
        </Text>
      ) : null}
    </>
  );
}
