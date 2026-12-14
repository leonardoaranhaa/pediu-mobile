import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Card, Field, OutlineButton, Page, PEDIU, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { takeAuthReturn } from "@/lib/guest-access";
import * as Auth from "@/lib/_core/auth";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";

export default function LoginScreen() {
  const { theme } = useAppPreferences();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = trpc.auth.login.useMutation({
    onSuccess: async (result) => {
      await Auth.clearUserInfo();
      await Auth.setSessionToken(result.token);
      await refresh();
      router.replace(takeAuthReturn(await Auth.getUserInfo()) as never);
    },
  });
  const canSubmit = !login.isPending && email.trim().length >= 3 && password.length >= 1;
  // Enter on a computer (or Go on the keyboard) signs in, like the button (QA R2-80).
  const submit = () => {
    if (canSubmit) login.mutate({ email: email.trim(), password });
  };

  return (
    <Page
      title="Entrar no Pediu"
      eyebrow="BEM-VINDO"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)" as never))}
    >
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 18 }}>
        <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: PEDIU.coral, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-8deg" }] }}>
          <Text style={{ color: PEDIU.white, fontSize: 48, fontWeight: "900", fontStyle: "italic", lineHeight: 52 }}>p</Text>
        </View>
        <Text style={{ color: PEDIU.ink, fontSize: 25, fontWeight: "800", letterSpacing: -0.7 }}>Pediu</Text>
        <Text style={[s.muted, { textAlign: "center", maxWidth: 300 }]}>
          Entre com a conta que você criou. Cliente, loja e entregas são contas separadas.
        </Text>
      </View>
      <Card>
        <Text style={s.sectionTitle}>Entrar</Text>
        <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" returnKeyType="next" onSubmitEditing={submit} />
        <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" returnKeyType="go" onSubmitEditing={submit} />
        {login.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{userFacingError(login.error)}</Text> : null}
        <PrimaryButton
          title={login.isPending ? "Entrando..." : "Entrar"}
          disabled={!canSubmit}
          onPress={submit}
        />
        <OutlineButton title="Criar uma conta" onPress={() => router.push("/register")} />
        <Text accessibilityRole="button" onPress={() => router.push("/forgot-password")} style={{ color: PEDIU.coral, fontWeight: "800", textAlign: "center", paddingVertical: 15, lineHeight: 18 }}>
          Esqueci a senha
        </Text>
      </Card>
      <View style={{ backgroundColor: theme.primarySoft, borderRadius: 18, padding: 15, flexDirection: "row", gap: 10 }}>
        <MaterialIcons name="lock" size={19} color={PEDIU.coral} />
        <Text style={[s.muted, { flex: 1 }]}>Use uma senha que só você conhece. Neste aparelho guardamos o acesso, e você pode encerrá-lo quando sair.</Text>
      </View>
    </Page>
  );
}
