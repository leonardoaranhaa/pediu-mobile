import { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { Page, Card, Row, ToggleRow, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { userFacingError } from "@/lib/user-message";
import { trpc } from "@/lib/trpc";
import { LAST_PAYMENT_METHOD_MESSAGE } from "@/shared/account-rules";

type MethodKey = "pixEnabled" | "cardEnabled" | "cashEnabled";
const METHOD_KEYS: MethodKey[] = ["pixEnabled", "cardEnabled", "cashEnabled"];

export default function PaymentMethodsPage() {
  const { isAuthenticated } = useAuth();
  const { theme } = useAppPreferences();
  const preferences = trpc.pediu.account.paymentPreferences.mine.useQuery(undefined, { enabled: isAuthenticated });
  const update = trpc.pediu.account.paymentPreferences.update.useMutation({ onSuccess: () => void preferences.refetch() });
  // Said in place when the last method would be turned off (the server refuses it too).
  const [blocked, setBlocked] = useState(false);
  if (!isAuthenticated) return <Page title="Pagamentos" eyebrow="COMO VOCÊ PAGA"><Card><Text style={s.sectionTitle}>Entre para gerenciar suas preferências</Text><Text style={s.muted}>Nenhum dado de cartão é armazenado nesta tela.</Text></Card></Page>;
  const pref = preferences.data;
  const toggle = (key: MethodKey, value: boolean) => {
    if (!pref) return;
    const othersOn = METHOD_KEYS.some((other) => other !== key && pref[other] === 1);
    if (!value && !othersOn) {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    update.mutate({ [key]: value });
  };
  return <Page title="Pagamentos" eyebrow="COMO VOCÊ PAGA">
    <Card>
      <Text style={s.sectionTitle}>Como você prefere pagar</Text>
      <Text style={s.muted}>Essas opções controlam os métodos exibidos para você. Elas não representam uma cobrança nem armazenam dados de cartão. Pelo menos uma fica ligada.</Text>
      {preferences.isLoading ? <Text style={s.muted}>Carregando preferências...</Text> : null}
      {pref ? <>
        <ToggleRow icon="pix" title="PIX" subtitle="Disponível no pedido" value={pref.pixEnabled === 1} onChange={(value) => toggle("pixEnabled", value)} />
        <ToggleRow icon="credit-card" title="Cartão" subtitle="Preferência de pagamento" value={pref.cardEnabled === 1} onChange={(value) => toggle("cardEnabled", value)} />
        <ToggleRow icon="payments" title="Dinheiro" subtitle="Pagamento na entrega" value={pref.cashEnabled === 1} onChange={(value) => toggle("cashEnabled", value)} />
      </> : null}
      {blocked ? <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>{LAST_PAYMENT_METHOD_MESSAGE}</Text> : null}
      {update.error && !blocked ? <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>{userFacingError(update.error)}</Text> : null}
    </Card>
    <Card>
      <Text style={s.sectionTitle}>Fiado</Text>
      <Text style={s.muted}>A loja libera o fiado e te passa um código. Você aceita as regras no app, e a opção aparece no pagamento dessa loja.</Text>
      <Row icon="account-balance-wallet" title="Minhas contas de fiado" subtitle="Código, extrato, vencimento e PIX" onPress={() => router.push("/account/fiado")} />
    </Card>
  </Page>;
}
