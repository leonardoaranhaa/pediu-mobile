import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, type TextInput } from "react-native";
import { LegalConsentCheckbox } from "@/components/legal-page";
import { StoreSignupForm } from "@/components/store-signup-form";
import { Card, Field, OutlineButton, Page, PEDIU, PrimaryButton, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { CONSENT_VERSION } from "@/shared/legal";
import * as Auth from "@/lib/_core/auth";
import { clearAuthIntent, peekAuthIntent, signupSteps, takeAuthReturn, type SignupRole } from "@/lib/guest-access";
import { geocodeTypedAddress } from "@/lib/location";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";
import { maskPhoneTyping } from "@/lib/br-fields";
import { PHONE_EXAMPLE, signupBlockerSummary, signupFieldErrors } from "@/lib/signup-validation";

function messageOf(error: unknown) {
  return userFacingError(error);
}

function isSignupRole(value: unknown): value is SignupRole {
  return value === "customer" || value === "merchant" || value === "courier";
}

const roleCopy: Record<SignupRole, { title: string; body: string; icon: "person" | "storefront" | "two-wheeler" }> = {
  customer: {
    title: "Cliente",
    body: "Pedir comida, mercado e acompanhar a entrega.",
    icon: "person",
  },
  merchant: {
    title: "Lojista",
    body: "Cadastrar a loja e receber pedidos.",
    icon: "storefront",
  },
  courier: {
    title: "Motoboy",
    body: "Fazer entregas depois da aprovação.",
    icon: "two-wheeler",
  },
};

export default function RegisterScreen() {
  const { refresh } = useAuth();
  const { theme } = useAppPreferences();
  const preset = peekAuthIntent()?.role ?? "customer";
  // The role choice opens the form as its own screen (?role=), so going back
  // (button, Android back or browser back) returns to the choice.
  const params = useLocalSearchParams<{ role?: string }>();
  const paramRole = isSignupRole(params.role) ? params.role : undefined;
  const [role, setRole] = useState<SignupRole>(paramRole ?? preset);
  const [step, setStep] = useState<"role" | "account" | "store" | "vehicle" | "pending">(
    paramRole ? "account" : "role",
  );
  useEffect(() => {
    if (!paramRole) return;
    setRole(paramRole);
    setStep((current) => (current === "role" ? "account" : current));
  }, [paramRole]);
  const [name, setName] = useState("");
  const emailRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  // Field messages show once a field was left or the button was tapped.
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; phone?: boolean; password?: boolean }>({});
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [pinKey, setPinKey] = useState(0);
  const [locating, setLocating] = useState(false);
  const [mapMessage, setMapMessage] = useState("");

  const finish = async (token: string) => {
    await Auth.clearUserInfo();
    await Auth.setSessionToken(token);
    await refresh();
  };

  const signup = trpc.auth.signup.useMutation({
    onSuccess: async (result) => {
      await finish(result.token);
      const next = signupSteps(role)[2];
      if (next === "store") setStep(next);
      else if (next === "vehicle") {
        // One courier form, in the courier central: it keeps a draft when the
        // app closes, checks the CNH and the plate and explains the pay.
        clearAuthIntent();
        router.replace("/courier" as never);
      } else router.replace(takeAuthReturn() as never);
    },
  });
  const createStore = trpc.pediu.stores.create.useMutation({
    onSuccess: () => {
      clearAuthIntent();
      router.replace("/seller" as never);
    },
  });

  const fieldErrors = signupFieldErrors({ name, email, password, phone });
  const accountReady = Object.keys(fieldErrors).length === 0;
  const shownError = (field: "name" | "email" | "phone" | "password") =>
    triedSubmit || touched[field] ? fieldErrors[field] : undefined;
  const blocker = signupBlockerSummary(fieldErrors, acceptedLegal);
  const submitSignup = () => {
    // The button stays tappable: a tap with something missing says what.
    setTriedSubmit(true);
    if (signup.isPending) return;
    if (!accountReady || !acceptedLegal) return;
    signup.mutate({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      password,
      intent: role === "customer" ? "customer" : role,
      // Stored with the new account in the same write, for every role.
      acceptedLegalVersion: CONSENT_VERSION,
    });
  };
  const backToRoles = () => {
    if (paramRole && router.canGoBack()) router.back();
    else setStep("role");
  };

  return (
    <Page
      title="Criar conta"
      eyebrow="COMECE AGORA"
      back
      onBack={step === "account" && !paramRole ? () => setStep("role") : undefined}
    >
      {step === "role" ? (
        <Card>
          <Text style={s.sectionTitle}>O que você quer fazer no Pediu?</Text>
          <Text style={s.muted}>Este papel fica nesta conta. Para usar outro, crie uma conta nova.</Text>
          {/* Rows with the title over the explanation: roomy with large text and
              read with a pause between the two (R2-75). */}
          {(Object.keys(roleCopy) as SignupRole[]).map((option) => (
            <Row
              key={option}
              icon={roleCopy[option].icon}
              title={roleCopy[option].title}
              subtitle={roleCopy[option].body}
              onPress={() => {
                setRole(option);
                router.push({ pathname: "/register", params: { role: option } });
              }}
            />
          ))}
          <OutlineButton title="Já tenho uma conta" onPress={() => router.push("/login")} />
        </Card>
      ) : null}

      {step === "account" ? (
        <Card>
          <Text style={s.sectionTitle}>{roleCopy[role].title}</Text>
          <Text style={s.muted}>{roleCopy[role].body}</Text>
          {/* Enter moves to the next field instead of dropping the focus (QA R3-78). */}
          <Field
            label="Nome"
            value={name}
            onChangeText={setName}
            onBlur={() => setTouched((current) => ({ ...current, name: true }))}
            error={shownError("name")}
            autoComplete="name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
          <Field
            label="E-mail"
            inputRef={emailRef}
            value={email}
            onChangeText={setEmail}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
            error={shownError("email")}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => phoneRef.current?.focus()}
          />
          <Field
            label="Telefone com DDD (opcional)"
            inputRef={phoneRef}
            value={phone}
            onChangeText={(value) => setPhone(maskPhoneTyping(value))}
            onBlur={() => setTouched((current) => ({ ...current, phone: true }))}
            error={shownError("phone")}
            placeholder={`Ex.: ${PHONE_EXAMPLE}`}
            keyboardType="phone-pad"
            autoComplete="tel"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <Field
            label="Senha"
            inputRef={passwordRef}
            value={password}
            onChangeText={setPassword}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            error={shownError("password")}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            returnKeyType="go"
            // Enter on a computer creates the account, like the button (QA R2-80).
            onSubmitEditing={submitSignup}
          />
          {shownError("password") ? null : <Text style={s.muted}>A senha precisa ter pelo menos 8 caracteres.</Text>}
          <LegalConsentCheckbox checked={acceptedLegal} onChange={setAcceptedLegal} />
          {blocker && (triedSubmit || (accountReady && !acceptedLegal)) ? (
            <Text accessibilityLiveRegion="polite" style={[s.muted, { color: theme.ink, fontWeight: "700" }]}>
              {blocker}
            </Text>
          ) : null}
          {signup.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{messageOf(signup.error)}</Text> : null}
          <PrimaryButton
            title={signup.isPending ? "Criando..." : role === "customer" ? "Criar conta" : "Continuar"}
            disabled={signup.isPending}
            onPress={submitSignup}
          />
          <OutlineButton title="Escolher outro papel" onPress={backToRoles} />
        </Card>
      ) : null}

      {step === "store" ? (
        <StoreSignupForm
          onCreated={() => {
            clearAuthIntent();
            router.replace("/seller" as never);
          }}
        />
      ) : null}
    </Page>
  );
}
