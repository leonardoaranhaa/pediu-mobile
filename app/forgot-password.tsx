import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Card, Field, OutlineButton, Page, PEDIU, PrimaryButton, s } from "@/components/pediu-page";
import { SupportEmailContact } from "@/components/support-contact";
import { emailError, passwordError, resetCodeError } from "@/lib/signup-validation";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";

function messageOf(error: unknown) {
  return userFacingError(error);
}

const RESET_EMAIL_SUBJECT = "Esqueci a senha";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  // Field messages show once a field was left or the button was tapped.
  const [touched, setTouched] = useState<{ email?: boolean; code?: boolean; password?: boolean }>({});
  const [triedReset, setTriedReset] = useState(false);
  const channels = trpc.auth.emailChannels.useQuery(undefined, { staleTime: 5 * 60_000 });
  const emailSends = channels.data?.passwordReset === true;
  const requestCode = trpc.auth.requestPasswordReset.useMutation({
    onSuccess: (result) => setNotice(result.message),
    onError: (error) => setNotice(messageOf(error)),
  });
  const reset = trpc.auth.resetPassword.useMutation();

  const errors = {
    email: emailError(email),
    code: resetCodeError(code),
    password: passwordError(password),
  };
  const shown = (field: keyof typeof errors) =>
    triedReset || touched[field] ? errors[field] : undefined;
  const leave = (field: keyof typeof errors) => () => setTouched((current) => ({ ...current, [field]: true }));
  const supportBody = `Olá, esqueci a senha do Pediu e preciso de um código para criar outra.\n\nE-mail da conta: ${email.trim()}\nNome:\n`;

  if (reset.isSuccess) {
    return (
      <Page title="Nova senha" eyebrow="SEGURANÇA" back>
        <Card>
          <Text style={s.sectionTitle}>Senha trocada</Text>
          <Text accessibilityLiveRegion="polite" style={s.muted}>
            Pronto. Entre com o e-mail da conta e a senha nova. As outras sessões foram encerradas.
          </Text>
          <PrimaryButton title="Entrar" onPress={() => router.replace("/login")} />
        </Card>
      </Page>
    );
  }

  const submitReset = () => {
    // The button stays tappable: a tap with something missing says what.
    setTriedReset(true);
    if (reset.isPending || errors.email || errors.code || errors.password) return;
    reset.mutate({
      email: email.trim(),
      code: code.trim(),
      nextPassword: password,
    });
  };

  return (
    <Page title="Nova senha" eyebrow="SEGURANÇA" back>
      <Card>
        <Text style={s.sectionTitle}>Esqueceu a senha?</Text>
        <Text style={s.muted}>
          {emailSends
            ? "Peça o código aqui: mandamos 8 números para o e-mail da conta. Ele vale 30 minutos."
            : "O envio do código por e-mail ainda não está ligado. Escreva para o suporte do Pediu a partir do e-mail da conta: a equipe responde com um código de 8 números, que vale 30 minutos."}
        </Text>
        <Field
          label="E-mail da conta"
          value={email}
          onChangeText={setEmail}
          onBlur={leave("email")}
          error={shown("email")}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        {emailSends ? (
          <OutlineButton
            title={requestCode.isPending ? "Pedindo..." : "Pedir código"}
            disabled={requestCode.isPending}
            onPress={() => {
              setTouched((current) => ({ ...current, email: true }));
              if (errors.email) return;
              requestCode.mutate({ email: email.trim() });
            }}
          />
        ) : null}
        {notice ? (
          <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.ink, fontWeight: "700" }}>
            {notice}
          </Text>
        ) : null}
        <SupportEmailContact subject={RESET_EMAIL_SUBJECT} body={supportBody} primary={!emailSends} />
      </Card>
      <Card>
        <Text style={s.sectionTitle}>Já tem o código?</Text>
        <Field
          label="Código de 8 números"
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 8))}
          onBlur={leave("code")}
          error={shown("code")}
          keyboardType="number-pad"
          maxLength={8}
        />
        <Field
          label="Nova senha"
          value={password}
          onChangeText={setPassword}
          onBlur={leave("password")}
          error={shown("password")}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          returnKeyType="go"
          // Enter on a computer changes the password, like the button (QA R2-80).
          onSubmitEditing={submitReset}
        />
        {shown("password") ? null : <Text style={s.muted}>A senha precisa ter pelo menos 8 caracteres.</Text>}
        {triedReset && errors.email ? (
          <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontWeight: "700" }}>
            Preencha o e-mail da conta, lá em cima.
          </Text>
        ) : null}
        {reset.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{messageOf(reset.error)}</Text> : null}
        <PrimaryButton
          title={reset.isPending ? "Trocando..." : "Trocar senha"}
          disabled={reset.isPending}
          onPress={submitReset}
        />
        <OutlineButton title="Voltar para entrar" onPress={() => router.replace("/login")} />
      </Card>
    </Page>
  );
}
