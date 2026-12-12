import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Card, Field, OutlineButton, Page, PEDIU, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import * as Auth from "@/lib/_core/auth";
import { newPasswordError } from "@/lib/signup-validation";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";

function messageOf(error: unknown) {
  return userFacingError(error);
}

export default function ChangePasswordScreen() {
  const { refresh } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  // Field messages show once a field was left or the button was tapped.
  const [touched, setTouched] = useState<{ current?: boolean; next?: boolean }>({});
  const [tried, setTried] = useState(false);
  const [changed, setChanged] = useState(false);
  const change = trpc.auth.changePassword.useMutation({
    onSuccess: async (result) => {
      await Auth.clearUserInfo();
      await Auth.setSessionToken(result.token);
      await refresh();
      // Says the change happened before leaving: going back in silence looked like nothing changed.
      setChanged(true);
    },
  });
  const errors = {
    current: currentPassword ? undefined : "Informe a senha atual.",
    next: newPasswordError(nextPassword, currentPassword),
  };
  const shown = (field: keyof typeof errors) => (tried || touched[field] ? errors[field] : undefined);
  const leave = (field: keyof typeof errors) => () => setTouched((value) => ({ ...value, [field]: true }));

  // The server's answer is about the passwords that were sent: once either is
  // edited (or sent again) it no longer applies, so it goes (QA R3-28).
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    if (change.error) change.reset();
  };

  const submit = () => {
    // The button stays tappable: a tap with something missing says what.
    setTried(true);
    if (change.error) change.reset();
    if (change.isPending || errors.current || errors.next) return;
    change.mutate({ currentPassword, nextPassword });
  };

  if (changed) {
    return (
      <Page title="Trocar senha" eyebrow="CONTA" back>
        <Card>
          <Text style={s.sectionTitle}>Senha alterada</Text>
          <Text accessibilityLiveRegion="polite" style={s.muted}>
            Pronto. Use a senha nova na próxima vez que entrar. As outras sessões foram encerradas e este aparelho continua conectado.
          </Text>
          <PrimaryButton title="Voltar ao perfil" onPress={() => router.back()} />
        </Card>
      </Page>
    );
  }

  return (
    <Page title="Trocar senha" eyebrow="CONTA" back>
      <Card>
        <Text style={s.sectionTitle}>Senha desta conta</Text>
        <Text style={s.muted}>Ao trocar, as outras sessões deixam de valer. Este aparelho continua conectado.</Text>
        <Field label="Senha atual" value={currentPassword} onChangeText={edit(setCurrentPassword)} onBlur={leave("current")} error={shown("current")} secureTextEntry autoCapitalize="none" />
        <Field label="Nova senha" value={nextPassword} onChangeText={edit(setNextPassword)} onBlur={leave("next")} error={shown("next")} secureTextEntry autoCapitalize="none" autoComplete="new-password" returnKeyType="go" onSubmitEditing={submit} />
        {shown("next") ? null : <Text style={s.muted}>A senha precisa ter pelo menos 8 caracteres e ser diferente da atual.</Text>}
        {change.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{messageOf(change.error)}</Text> : null}
        <PrimaryButton
          title={change.isPending ? "Salvando..." : "Salvar nova senha"}
          disabled={change.isPending}
          onPress={submit}
        />
        <OutlineButton title="Voltar" onPress={() => router.back()} />
      </Card>
    </Page>
  );
}
