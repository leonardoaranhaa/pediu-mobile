import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { Page, Card, Field, PrimaryButton, OutlineButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { maskBrazilPhone, maskPhoneTyping } from "@/lib/br-fields";
import { emailError, nameError, phoneError, PHONE_EXAMPLE } from "@/lib/signup-validation";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";

/** A short line under a button saying what just happened (read by TalkBack too). */
function Notice({ text, tone }: { text: string; tone: "ok" | "error" | "info" }) {
  const { theme } = useAppPreferences();
  const color = tone === "ok" ? theme.success : tone === "error" ? theme.danger : theme.ink;
  return (
    <Text accessibilityLiveRegion="polite" style={{ color, fontSize: 13, fontWeight: "800" }}>
      {text}
    </Text>
  );
}

/** Shows a stored phone the way it is typed here; leaves other formats as they are. */
function phoneForField(stored: string | null | undefined) {
  if (!stored) return "";
  const digits = stored.replace(/\D/g, "");
  return digits.length === 10 || digits.length === 11 ? maskBrazilPhone(digits) : stored;
}

export default function PersonalDataPage() {
  const { isAuthenticated, refresh } = useAuth();
  const profile = trpc.pediu.account.profile.mine.useQuery(undefined, { enabled: isAuthenticated });
  const channels = trpc.auth.emailChannels.useQuery(undefined, { enabled: isAuthenticated, staleTime: 5 * 60_000 });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [nameNotice, setNameNotice] = useState<string | null>(null);
  const [phoneNotice, setPhoneNotice] = useState<string | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);

  const saveName = trpc.pediu.account.profile.update.useMutation({
    onSuccess: async () => {
      setNameNotice("Nome salvo.");
      await profile.refetch();
      await refresh();
    },
  });
  const savePhone = trpc.pediu.account.profile.update.useMutation({
    onSuccess: async (saved) => {
      setPhoneNotice(saved.phone ? "Telefone salvo." : "Telefone removido.");
      await profile.refetch();
    },
  });
  const requestEmailChange = trpc.pediu.account.profile.requestEmailChange.useMutation();

  useEffect(() => {
    if (!profile.data) return;
    setName(profile.data.name ?? "");
    setPhone(phoneForField(profile.data.phone));
    setEmail(profile.data.email ?? "");
  }, [profile.data]);

  if (!isAuthenticated) return <Page title="Dados pessoais" eyebrow="SUA CONTA"><Card><Text style={s.sectionTitle}>Entre para editar seus dados</Text><Text style={s.muted}>Entre na sua conta para ver e mudar seu nome, telefone e e-mail.</Text></Card></Page>;

  const savedName = profile.data?.name ?? "";
  const nameProblem = nameError(name);
  const nameChanged = name.trim() !== savedName.trim();

  const savedPhone = phoneForField(profile.data?.phone);
  const phoneProblem = phoneError(phone);
  const phoneChanged = phone.trim() !== savedPhone.trim();

  const currentEmail = profile.data?.email?.toLowerCase() ?? "";
  const emailChanged = email.trim().toLowerCase() !== currentEmail;
  const emailProblem = emailChanged ? emailError(email) : undefined;
  // Without an e-mail sender the confirmation link never leaves the server: say so.
  const emailChangeOff = channels.data ? !channels.data.emailChange : false;
  const emailResult = requestEmailChange.data;

  return <Page title="Dados pessoais" eyebrow="SUA CONTA">
    <Card>
      <Text style={s.sectionTitle}>Seu nome</Text>
      <Text style={s.muted}>O papel desta conta não muda. Para usar outro, crie uma conta nova.</Text>
      <Field
        label="NOME"
        value={name}
        onChangeText={(value) => { setName(value); setNameNotice(null); }}
        placeholder="Seu nome"
        autoComplete="name"
        error={nameChanged ? nameProblem : undefined}
      />
      {saveName.error ? <Notice tone="error" text={userFacingError(saveName.error)} /> : null}
      {nameNotice && !nameChanged ? <Notice tone="ok" text={nameNotice} /> : null}
      <PrimaryButton
        title={saveName.isPending ? "Salvando..." : "Salvar nome"}
        onPress={() => saveName.mutate({ name: name.trim() })}
        disabled={saveName.isPending || !!nameProblem || !nameChanged}
      />
    </Card>
    <Card>
      <Text style={s.sectionTitle}>Telefone</Text>
      <Text style={s.muted}>A loja e o entregador usam este número se precisarem falar com você sobre um pedido.</Text>
      <Field
        // "Com DDD" goes in the label: in the placeholder it pushed the example
        // past the edge with large text ("(11) 98765-") (QA R3-32).
        label="TELEFONE COM DDD"
        value={phone}
        onChangeText={(value) => { setPhone(maskPhoneTyping(value)); setPhoneNotice(null); }}
        onBlur={() => setPhoneTouched(true)}
        placeholder={`Ex.: ${PHONE_EXAMPLE}`}
        keyboardType="phone-pad"
        autoComplete="tel"
        error={phoneTouched && phoneChanged ? phoneProblem : undefined}
      />
      {savePhone.error ? <Notice tone="error" text={userFacingError(savePhone.error)} /> : null}
      {phoneNotice && !phoneChanged ? <Notice tone="ok" text={phoneNotice} /> : null}
      <PrimaryButton
        title={savePhone.isPending ? "Salvando..." : phone.trim() || !savedPhone ? "Salvar telefone" : "Remover telefone"}
        onPress={() => {
          setPhoneTouched(true);
          if (phoneProblem) return;
          savePhone.mutate({ phone: phone.trim() });
        }}
        disabled={savePhone.isPending || !phoneChanged}
      />
    </Card>
    <Card>
      <Text style={s.sectionTitle}>E-mail</Text>
      {emailChangeOff ? (
        <>
          <Text style={s.muted}>Seu e-mail de entrada é {profile.data?.email ?? "o que você cadastrou"}.</Text>
          <Notice
            tone="info"
            text="Para trocar o e-mail, o Pediu precisa mandar um link de confirmação, e o envio de e-mail ainda não está ligado. Peça a troca ao suporte."
          />
          <OutlineButton
            title="Pedir a troca ao suporte"
            onPress={() =>
              // Opens the chamado already filled in, so there is nothing to explain from scratch (QA R3-29).
              router.push({
                pathname: "/support",
                params: {
                  subject: "Trocar o e-mail da conta",
                  body: `Quero trocar o e-mail da minha conta.\nE-mail atual: ${profile.data?.email ?? ""}\nE-mail novo: `,
                },
              })
            }
          />
        </>
      ) : (
        <>
          <Text style={s.muted}>O novo endereço só vale depois que você abrir o link de confirmação que mandamos para ele.</Text>
          <Field
            label="NOVO E-MAIL"
            value={email}
            onChangeText={(value) => { setEmail(value); requestEmailChange.reset(); }}
            onBlur={() => setEmailTouched(true)}
            placeholder="seu@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={emailTouched ? emailProblem : undefined}
          />
          {requestEmailChange.error ? <Notice tone="error" text={userFacingError(requestEmailChange.error)} /> : null}
          {emailResult?.verificationSent ? (
            <Notice tone="ok" text={`Mandamos um link de confirmação para ${email.trim()}. O e-mail muda quando você abrir o link (vale 30 minutos).`} />
          ) : null}
          {emailResult && !emailResult.verificationSent && !emailResult.unchanged ? (
            <Notice tone="error" text="Não conseguimos mandar o e-mail de confirmação agora. Seu e-mail continua o mesmo. Tente de novo mais tarde ou peça a troca ao suporte." />
          ) : null}
          <OutlineButton
            title={requestEmailChange.isPending ? "Enviando..." : "Enviar confirmação"}
            onPress={() => {
              setEmailTouched(true);
              if (emailProblem) return;
              requestEmailChange.mutate({ email: email.trim() });
            }}
            disabled={requestEmailChange.isPending || !emailChanged}
          />
        </>
      )}
    </Card>
  </Page>;
}
