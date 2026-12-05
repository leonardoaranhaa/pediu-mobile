import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Card, Field, PEDIU, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { confirmAction } from "@/lib/confirm";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";

export function DeleteAccount() {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const closeAccount = trpc.pediu.account.profile.close.useMutation({
    onSuccess: async () => {
      await logout();
      router.replace("/(tabs)");
    },
  });

  const ask = () => {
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

  if (!open) {
    return (
      <Text accessibilityRole="button" onPress={() => setOpen(true)} style={{ color: PEDIU.muted, fontWeight: "700", textAlign: "center", paddingVertical: 14 }}>
        Excluir minha conta
      </Text>
    );
  }

  return (
    <Card>
      <Text style={s.sectionTitle}>Excluir minha conta</Text>
      <Text style={s.muted}>
        A conta sai do Pediu. Pedidos antigos continuam no histórico, sem os seus dados.
      </Text>
      <Field
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
      />
      {closeAccount.error ? (
        <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>
          {userFacingError(closeAccount.error)}
        </Text>
      ) : null}
      <PrimaryButton
        title={closeAccount.isPending ? "Excluindo..." : "Excluir minha conta"}
        disabled={closeAccount.isPending || password.length < 1}
        onPress={ask}
      />
    </Card>
  );
}
