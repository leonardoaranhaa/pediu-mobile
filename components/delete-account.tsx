import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { PediuPressable } from "@/components/pediu-motion";
import { Card, Field, OutlineButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { confirmAction, showMessage } from "@/lib/confirm";
import { deleteAccountCopy, openOrderCount } from "@/lib/delete-account-copy";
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
  const { logout, user } = useAuth();
  const { theme } = useAppPreferences();
  const [open, setOpen] = useState(false);
  // A store owner also loses the store: say so, and wait for open orders (QA R3-09).
  const isMerchant = user?.role === "merchant" || Boolean(user?.roles?.includes("merchant"));
  const store = trpc.pediu.stores.mine.useQuery(undefined, { enabled: open && isMerchant });
  const storeOrders = trpc.pediu.orders.storeMine.useQuery(undefined, {
    enabled: open && isMerchant && Boolean(store.data?.id),
    refetchInterval: open ? 15_000 : false,
  });
  const hasStore = isMerchant && Boolean(store.data);
  const copy = deleteAccountCopy({
    isMerchant: hasStore,
    storeName: store.data?.name,
    openStoreOrders: openOrderCount(storeOrders.data),
  });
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
    if (passwordProblem || copy.blocked) return;
    void confirmAction({
      title: hasStore ? "Excluir sua conta e a loja?" : "Excluir sua conta?",
      message: copy.confirm,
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
      <Text style={s.muted}>{copy.intro}</Text>
      {copy.blocked ? (
        <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontWeight: "700" }}>
          {copy.blocked}
        </Text>
      ) : null}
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
        accessibilityHint={copy.blocked ?? undefined}
        accessibilityState={{ disabled: closeAccount.isPending || Boolean(copy.blocked) }}
        disabled={closeAccount.isPending || Boolean(copy.blocked)}
        onPress={ask}
        style={[
          s.primary,
          { backgroundColor: theme.danger, shadowColor: theme.danger },
          closeAccount.isPending || copy.blocked ? { opacity: 0.5, shadowOpacity: 0, elevation: 0 } : null,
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
