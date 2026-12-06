import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { PediuPressable } from "@/components/pediu-motion";
import { Card, Field, OutlineButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { confirmAction, showMessage } from "@/lib/confirm";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";

const DELETED_MESSAGE =
  "Sua conta saiu do Pediu. Pedidos antigos continuam no histórico, sem os seus dados.";

/**
 * The one way to delete the account from the app (Perfil and Termos e
 * privacidade both show this): password, a last question, then a message
 * saying the account is gone.
 */
export function DeleteAccount() {
  const { logout } = useAuth();
  const { theme } = useAppPreferences();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const closeAccount = trpc.pediu.account.profile.close.useMutation({
    onSuccess: async () => {
      await logout();
      router.replace("/(tabs)");
      showMessage({ title: "Conta excluída", message: DELETED_MESSAGE });
    },
  });
  const passwordProblem = password ? undefined : "Digite sua senha para confirmar.";

  const ask = () => {
    setTried(true);
    if (passwordProblem) return;
    void confirmAction({
      title: "Excluir sua conta?",
      message:
        "A conta sai do Pediu e o e-mail pode ser usado numa conta nova. Pedidos antigos continuam no histórico, sem os seus dados. Para usar outro papel, crie uma conta nova.",
      confirmText: "Excluir",
      cancelText: "Manter conta",
      destructive: true,
    }).then((confirmed) => {
      if (confirmed) closeAccount.mutate({ password });
    });
  };

  const cancel = () => {
    setOpen(false);
    setPassword("");
    setTried(false);
    closeAccount.reset();
  };

  if (!open) {
    return (
      <PediuPressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={{ minHeight: 48, alignItems: "center", justifyContent: "center", paddingVertical: 12 }}
      >
        <Text style={{ color: theme.muted, fontWeight: "700", textAlign: "center" }}>Excluir minha conta</Text>
      </PediuPressable>
    );
  }

  return (
    <Card>
      <Text style={s.sectionTitle}>Excluir minha conta</Text>
      <Text style={s.muted}>
        A conta sai do Pediu na hora. Pedidos antigos continuam no histórico, sem os seus dados.
      </Text>
      <Field
        label="Senha"
        value={password}
        onChangeText={setPassword}
        error={tried ? passwordProblem : undefined}
        secureTextEntry
        autoCapitalize="none"
      />
      {closeAccount.error ? (
        <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontWeight: "700" }}>
          {userFacingError(closeAccount.error)}
        </Text>
      ) : null}
      {/* Danger fill with the card color as text: white on red in light, dark on salmon in dark. */}
      <PediuPressable
        accessibilityRole="button"
        accessibilityLabel={closeAccount.isPending ? "Excluindo..." : "Excluir minha conta"}
        accessibilityState={{ disabled: closeAccount.isPending }}
        disabled={closeAccount.isPending}
        onPress={ask}
        style={[
          s.primary,
          { backgroundColor: theme.danger, shadowColor: theme.danger },
          closeAccount.isPending ? { opacity: 0.5, shadowOpacity: 0, elevation: 0 } : null,
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <MaterialIcons name="delete-outline" size={18} color={theme.card} />
          <Text style={[s.primaryText, { color: theme.card }]}>
            {closeAccount.isPending ? "Excluindo..." : "Excluir minha conta"}
          </Text>
        </View>
      </PediuPressable>
      <OutlineButton title="Cancelar" onPress={cancel} disabled={closeAccount.isPending} />
    </Card>
  );
}
