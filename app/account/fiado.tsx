import { useState } from "react";
import { Image, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  Card,
  Field,
  OutlineButton,
  Page,
  PrimaryButton,
  Row,
  s,
} from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { trpc } from "@/lib/trpc";
import { userFacingError } from "@/lib/user-message";
import { fiadoEntryLabel, fiadoMoney, fiadoShortDate } from "@/lib/fiado-copy";

/**
 * The customer's store credit: link an account with the store's code after
 * reading the rules, see what is owed and when, and pay by PIX.
 */
export default function FiadoPage() {
  const { isAuthenticated } = useAuth();
  const { theme } = useAppPreferences();
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(typeof params.code === "string" ? params.code : "");
  const [checkingCode, setCheckingCode] = useState("");
  const [openAccount, setOpenAccount] = useState<number>();
  const [payAmount, setPayAmount] = useState("");

  const accounts = trpc.pediu.fiado.mine.useQuery(undefined, { enabled: isAuthenticated });
  const preview = trpc.pediu.fiado.previewInvite.useQuery(
    { code: checkingCode },
    { enabled: isAuthenticated && checkingCode.length >= 4, retry: false },
  );
  const accept = trpc.pediu.fiado.acceptInvite.useMutation({
    onSuccess: () => {
      setCode("");
      setCheckingCode("");
      void accounts.refetch();
    },
  });
  const statement = trpc.pediu.fiado.statement.useQuery(
    { accountId: openAccount ?? 0 },
    { enabled: Boolean(openAccount) },
  );
  const pay = trpc.pediu.fiado.pay.useMutation();
  const paymentStatus = trpc.pediu.fiado.paymentStatus.useQuery(
    { paymentId: pay.data?.paymentId ?? 0 },
    {
      enabled: Boolean(pay.data?.paymentId),
      refetchInterval: (query) => (query.state.data?.status === "pending" ? 5000 : false),
    },
  );
  const paid = paymentStatus.data?.status === "paid";

  if (!isAuthenticated) {
    return (
      <Page title="Fiado" eyebrow="CONTAS NAS LOJAS">
        <Card>
          <Text style={s.sectionTitle}>Entre para ver o seu fiado</Text>
          <Text style={s.muted}>O fiado aparece aqui depois que você aceita o convite de uma loja.</Text>
        </Card>
      </Page>
    );
  }

  const danger = { color: theme.danger, fontSize: 13, fontWeight: "700" as const };

  return (
    <Page title="Fiado" eyebrow="CONTAS NAS LOJAS">
      {accounts.isLoading ? <Card><Text style={s.muted}>Carregando suas contas...</Text></Card> : null}
      {accounts.isError ? <Card><Text style={danger}>{userFacingError(accounts.error)}</Text></Card> : null}

      {accounts.data?.map((account) => {
        const selected = openAccount === account.accountId;
        const owes = Number(account.balance) > 0;
        return (
          <Card key={account.accountId}>
            <Text style={s.sectionTitle}>{account.storeName}</Text>
            {account.overdue && account.overdueSince ? (
              <Text accessibilityLiveRegion="polite" style={danger}>
                A conta venceu em {fiadoShortDate(account.overdueSince)}. As compras fiadas ficam pausadas até o pagamento.
              </Text>
            ) : null}
            {account.blocked ? (
              <Text style={danger}>A loja pausou o seu fiado. Fale com ela para voltar.</Text>
            ) : null}
            <Text style={s.muted}>
              Você deve {fiadoMoney(account.balance)} · Disponível {fiadoMoney(account.available)} de {fiadoMoney(account.creditLimit)}
            </Text>
            {owes && account.nextDueDate && !account.overdue ? (
              <Text style={s.muted}>
                {fiadoMoney(account.amountDue)} vence em {fiadoShortDate(account.nextDueDate)}.
              </Text>
            ) : null}
            <Text style={s.muted}>
              As compras de um mês vencem no dia {account.dueDay} do mês seguinte.
              {Number(account.lateFeePercent) > 0
                ? ` Depois do vencimento, a loja cobra multa única de ${String(account.lateFeePercent).replace(".", ",")}%, sem juros.`
                : " Sem multa e sem juros."}
            </Text>
            <OutlineButton
              title={selected ? "Fechar extrato" : "Ver extrato e pagar"}
              onPress={() => {
                setOpenAccount(selected ? undefined : account.accountId);
                setPayAmount(owes ? Number(account.balance).toFixed(2).replace(".", ",") : "");
                pay.reset();
              }}
            />
            {selected ? (
              <View style={{ gap: 10 }}>
                {owes ? (
                  <>
                    <Field
                      label="VALOR DO PIX (R$)"
                      value={payAmount}
                      onChangeText={setPayAmount}
                      keyboardType="decimal-pad"
                      hint="Pode pagar tudo ou uma parte. O valor sai da conta assim que o PIX é confirmado."
                    />
                    <PrimaryButton
                      title={pay.isPending ? "Gerando PIX..." : "Pagar por PIX"}
                      disabled={pay.isPending || paid}
                      onPress={() => {
                        const amount = payAmount.replace(",", ".").trim();
                        pay.mutate({
                          accountId: account.accountId,
                          ...(/^\d+(\.\d{1,2})?$/.test(amount) ? { amount } : {}),
                        });
                      }}
                    />
                  </>
                ) : (
                  <Text style={s.muted}>Nada em aberto nesta loja.</Text>
                )}
                {pay.error ? <Text style={danger}>{userFacingError(pay.error)}</Text> : null}
                {pay.data && !paid ? (
                  <View style={{ gap: 8 }}>
                    <Text style={s.muted}>
                      PIX de {fiadoMoney(pay.data.amount)}. Ele vale por 30 minutos.
                    </Text>
                    {pay.data.qrCodeBase64 ? (
                      <Image
                        accessibilityLabel="QR code do PIX"
                        source={{ uri: `data:image/png;base64,${pay.data.qrCodeBase64}` }}
                        style={{ width: 180, height: 180 }}
                      />
                    ) : null}
                    <Text selectable style={s.muted}>
                      PIX copia e cola: {pay.data.qrCode}
                    </Text>
                  </View>
                ) : null}
                {paid ? (
                  <Text accessibilityLiveRegion="polite" style={{ color: theme.success, fontWeight: "700" }}>
                    Pagamento confirmado. O valor já saiu da sua conta na loja.
                  </Text>
                ) : null}
                <Text style={s.sectionTitle}>Extrato</Text>
                {statement.isLoading ? <Text style={s.muted}>Carregando...</Text> : null}
                {statement.data?.length === 0 ? <Text style={s.muted}>Nenhum lançamento ainda.</Text> : null}
                {statement.data?.map((entry) => (
                  <Row
                    key={entry.id}
                    bare
                    icon={entry.type === "credit" || entry.type === "late_fee" ? "shopping-bag" : "check-circle"}
                    title={`${fiadoEntryLabel(entry.type)} · ${fiadoMoney(entry.amount)}`}
                    subtitle={`${new Date(entry.createdAt).toLocaleDateString("pt-BR")}${entry.note ? ` · ${entry.note}` : ""}`}
                  />
                ))}
              </View>
            ) : null}
          </Card>
        );
      })}

      <Card>
        <Text style={s.sectionTitle}>Tenho um código de uma loja</Text>
        <Text style={s.muted}>
          A loja libera o fiado e te passa um código. Antes de aceitar, você lê o limite, o vencimento e as regras.
        </Text>
        <Field
          label="CÓDIGO DO CONVITE"
          value={code}
          onChangeText={(value) => {
            setCode(value);
            accept.reset();
          }}
          autoCapitalize="characters"
          placeholder="Ex.: K7M2QX"
        />
        <OutlineButton
          title="Ver as regras"
          disabled={code.trim().length < 4}
          onPress={() => setCheckingCode(code.trim())}
        />
        {preview.isError ? <Text style={danger}>{userFacingError(preview.error)}</Text> : null}
        {preview.data ? (
          <View style={{ gap: 6 }}>
            <Text style={s.sectionTitle}>Fiado na {preview.data.storeName}</Text>
            {preview.data.rules.map((line) => (
              <Text key={line} style={s.muted}>• {line}</Text>
            ))}
            <PrimaryButton
              title={accept.isPending ? "Aceitando..." : "Li e aceito as regras"}
              disabled={accept.isPending}
              onPress={() => accept.mutate({ code: checkingCode, acceptedRules: true })}
            />
            {accept.error ? <Text style={danger}>{userFacingError(accept.error)}</Text> : null}
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={s.sectionTitle}>Como funciona</Text>
        <Text style={s.muted}>
          O fiado é um crédito da própria loja. O Pediu só registra as compras e os pagamentos, e cada loja vê apenas a conta dela.
        </Text>
      </Card>
    </Page>
  );
}
