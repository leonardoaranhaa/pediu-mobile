import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, Linking, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { router, useLocalSearchParams } from "expo-router";
import {
  Card,
  Page,
  PrimaryButton,
  OutlineButton,
  PEDIU,
  s,
} from "@/components/pediu-page";
import { PediuMascot } from "@/components/pediu-mascot";
import { useAppPreferences } from "@/lib/app-preferences";
import { trpc } from "@/lib/trpc";
import { themedStyleSheet } from "@/lib/themed-style-sheet";
import { brl } from "@/lib/order-copy";

function money(value: string | undefined) {
  const amount = Number(value);
  return value && Number.isFinite(amount) ? brl(amount) : "—";
}

/**
 * The buttons wake up a moment after the screen opens: an extra tap on
 * "Confirmar pedido" landing here must not leave the screen (QA R2-88).
 */
const ARM_DELAY_MS = 700;

export default function OrderSuccessPage() {
  const { orderId, paymentId, total } = useLocalSearchParams<{
    orderId?: string;
    paymentId?: string;
    total?: string;
  }>();
  const { theme, customization } = useAppPreferences();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  const paymentIdNumber = Number(paymentId);
  const paymentQuery = trpc.pediu.payments.get.useQuery(
    { paymentId: paymentIdNumber },
    {
      enabled: Number.isInteger(paymentIdNumber) && paymentIdNumber > 0,
      refetchInterval: (query) =>
        query.state.data?.status === "pending" ? 5000 : false,
    },
  );
  const validOrder = Boolean(
    orderId && Number.isInteger(Number(orderId)) && Number(orderId) > 0,
  );
  const pixPending =
    paymentQuery.data?.method === "pix" &&
    paymentQuery.data.status === "pending";
  const pixHasCharge = Boolean(
    paymentQuery.data?.pixQrCode ||
      paymentQuery.data?.pixQrCodeBase64 ||
      paymentQuery.data?.pixTicketUrl,
  );
  const pixFailed =
    paymentQuery.data?.method === "pix" &&
    (paymentQuery.data.status === "failed" ||
      paymentQuery.data.status === "cancelled");

  if (!validOrder) {
    return (
      <Page title="Pedido" eyebrow="CONFIRMAÇÃO">
        <Card>
          <Text style={s.sectionTitle}>Pedido inválido</Text>
          <Text style={s.muted}>
            Não foi possível identificar o pedido criado.
          </Text>
        </Card>
      </Page>
    );
  }

  return (
    <Page
      title={
        pixPending
          ? "Aguardando pagamento"
          : pixFailed
            ? "Pagamento não concluído"
            : "Pedido confirmado"
      }
      eyebrow={pixPending ? "PIX" : pixFailed ? "PIX" : "TUDO CERTO"}
      onBack={() => router.replace("/(tabs)" as never)}
      dock={
        // Same side margins as the content: the buttons no longer touch the edges (QA R2-11).
        <View style={[styles.dock, { backgroundColor: theme.canvas, borderTopColor: theme.line }]}>
          <View style={styles.dockInner}>
            <PrimaryButton
              title="Acompanhar pedido"
              onPress={() => {
                if (!armed) return;
                router.replace({
                  pathname: "/order/track",
                  params: { orderId, paymentId: paymentId ?? "" },
                });
              }}
            />
            <OutlineButton
              title="Voltar ao início"
              onPress={() => {
                if (armed) router.replace("/(tabs)" as never);
              }}
            />
          </View>
        </View>
      }
    >
      <Card>
        <View
          style={{
            width: 58,
            height: 58,
            borderRadius: 20,
            backgroundColor: PEDIU.coralSoft,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12,
          }}
        >
          {/* A clock while the PIX is unpaid: a check read as "paid" (QA R3-45). */}
          {pixPending ? (
            <MaterialIcons name="schedule" size={32} color={PEDIU.coral} accessibilityLabel="Aguardando" />
          ) : pixFailed ? (
            <MaterialIcons name="error-outline" size={32} color={PEDIU.coral} />
          ) : (
            <Text style={{ color: PEDIU.coral, fontSize: 30, fontWeight: "900" }}>✓</Text>
          )}
        </View>
        <Text style={s.sectionTitle}>
          {pixPending
            ? "Aguardando pagamento do PIX"
            : pixFailed
              ? "O PIX não foi pago"
              : "Recebemos seu pedido"}
        </Text>
        <Text style={s.body}>
          {pixPending
            ? pixHasCharge
              ? "A loja só recebe o pedido depois que o PIX for aprovado. Pague com o QR Code ou o código abaixo."
              : "A loja só recebe o pedido depois que o PIX for aprovado. Os dados para pagar aparecem abaixo assim que ficarem prontos."
            : pixFailed
              ? "A cobrança não foi concluída. O pedido não segue para a loja."
              : "O estabelecimento recebeu a solicitação e poderá atualizar o status a qualquer momento."}
        </Text>
        {customization.mascotEnabled ? (
          <View
            style={{ alignItems: "center", marginTop: 12, marginBottom: 2 }}
          >
            <PediuMascot
              theme={theme}
              styleId={customization.mascotStyle}
              reaction={pixPending || pixFailed ? "curious" : "full"}
              motionEnabled={customization.motionEnabled}
              showSpeech
              speechText={
                pixPending
                  ? "O pedido só segue para a loja depois do PIX."
                  : undefined
              }
              speechSide="right"
            />
          </View>
        ) : null}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: PEDIU.line,
            marginTop: 16,
            paddingTop: 16,
            gap: 6,
          }}
        >
          <Text style={s.muted}>Número do pedido</Text>
          <Text style={{ color: PEDIU.ink, fontSize: 22, fontWeight: "900" }}>
            #{orderId}
          </Text>
          <Text style={s.muted}>Total confirmado: {money(total)}</Text>
        </View>
      </Card>
      {paymentQuery.data?.method === "pix" ? (
        <Card>
          <Text style={s.sectionTitle}>
            {paymentQuery.data.status === "paid"
              ? "PIX confirmado"
              : paymentQuery.data.status === "failed"
                ? "PIX recusado"
                : paymentQuery.data.status === "cancelled"
                  ? "PIX cancelado"
                  : "Pague com PIX"}
          </Text>
          {paymentQuery.data.status === "pending" ? (
            <>
              {paymentQuery.data.pixQrCodeBase64 ? (
                <Image
                  accessibilityLabel="QR Code Pix do pedido"
                  source={{
                    uri: `data:image/png;base64,${paymentQuery.data.pixQrCodeBase64}`,
                  }}
                  resizeMode="contain"
                  style={{ width: 220, height: 220, alignSelf: "center" }}
                />
              ) : null}
              {paymentQuery.data.pixQrCode ? (
                <Text selectable style={s.muted}>
                  Pix copia e cola: {paymentQuery.data.pixQrCode}
                </Text>
              ) : null}
              {paymentQuery.data.pixTicketUrl ? (
                <Pressable
                  onPress={() =>
                    void Linking.openURL(paymentQuery.data!.pixTicketUrl!)
                  }
                  style={{
                    minHeight: 48,
                    borderRadius: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: PEDIU.coral,
                  }}
                >
                  <Text style={{ color: PEDIU.white, fontWeight: "900" }}>
                    Abrir pagamento PIX
                  </Text>
                </Pressable>
              ) : null}
              {!paymentQuery.data.pixQrCode &&
              !paymentQuery.data.pixQrCodeBase64 &&
              !paymentQuery.data.pixTicketUrl ? (
                <Text style={s.muted}>
                  Ainda não há QR Code nem código para pagar este PIX. Esta
                  tela se atualiza sozinha; se nada aparecer em alguns
                  minutos, fale com a loja antes de pagar de outro jeito.
                </Text>
              ) : null}
              <Text style={s.muted}>
                Assim que o pagamento for confirmado, o pedido segue para a loja.
              </Text>
            </>
          ) : paymentQuery.data.status === "failed" ? (
            <Text style={s.muted}>
              O Mercado Pago não aprovou esta cobrança. Consulte o pedido ou
              entre em contato com a loja.
            </Text>
          ) : paymentQuery.data.status === "cancelled" ? (
            <Text style={s.muted}>Esta cobrança PIX foi cancelada.</Text>
          ) : (
            <Text style={s.muted}>Pagamento confirmado pelo Mercado Pago.</Text>
          )}
        </Card>
      ) : null}
    </Page>
  );
}

const styles = themedStyleSheet(() => ({
  dock: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    alignItems: "center",
  },
  dockInner: { width: "100%", maxWidth: 560, gap: 10 },
}));
