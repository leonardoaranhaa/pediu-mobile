import { router } from "expo-router";
import { useState } from "react";
import { Modal, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { MaterialIcons } from "@expo/vector-icons";
import { AssistantChat } from "@/components/assistant-chat";
import { edgeModalProps } from "@/components/edge-modal";
import { Page, Card, PEDIU, s } from "@/components/pediu-page";
import { replayHomeTour } from "@/components/home-tour";
import { useAuth } from "@/hooks/use-auth";

const FAQ = [
  ["Onde está meu pedido?", "Abra o pedido no histórico para acompanhar o status e, quando disponível, o rastreio."],
  ["Meu pagamento falhou", "Confira a forma de pagamento e tente de novo. No PIX, conclua o pagamento na hora indicada."],
  ["Quero cancelar um pedido", "O cancelamento depende do estado atual do pedido e das regras da loja."],
];

export default function HelpScreen() {
  const { user, isAuthenticated } = useAuth();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const roles = new Set(user?.roles ?? []);
  // The same assistant as the mascot on Início, also reachable from Ajuda (R2-63).
  const audience = !isAuthenticated
    ? "guest"
    : user?.role === "merchant" || roles.has("merchant")
      ? "merchant"
      : user?.role === "courier" || roles.has("courier")
        ? "courier"
        : "customer";
  return <Page title="Ajuda e suporte" eyebrow="ATENDIMENTO" back>
    <View style={{ gap: 10 }}>{FAQ.map(([q, a]) => <Card key={q}><Text style={s.sectionTitle}>{q}</Text><Text style={s.muted}>{a}</Text></Card>)}</View>
    <Pressable onPress={() => router.push("/support" as never)} style={{ backgroundColor: PEDIU.coral, borderRadius: 16, padding: 16, alignItems: "center", marginTop: 10 }}><Text style={{ color: PEDIU.onPrimary, fontWeight: "900" }}>Falar com suporte</Text></Pressable>
    <Pressable
      accessibilityHint="Abre um chamado sobre algo que não funcionou no app"
      onPress={() => router.push({ pathname: "/support", params: { kind: "app", subject: "Problema no app" } } as never)}
      style={{ flexDirection: "row", gap: 8, borderRadius: 16, padding: 16, minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4, borderWidth: 1, borderColor: PEDIU.line }}
    >
      <MaterialIcons name="bug-report" size={20} color={PEDIU.ink} />
      <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>Relatar problema no app</Text>
    </Pressable>
    <Pressable
      accessibilityHint="Abre o assistente do Pediu"
      onPress={() => setAssistantOpen(true)}
      style={{ flexDirection: "row", gap: 8, borderRadius: 16, padding: 16, minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4, borderWidth: 1, borderColor: PEDIU.line }}
    >
      <MaterialIcons name="auto-awesome" size={20} color={PEDIU.ink} />
      <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>Perguntar ao assistente</Text>
    </Pressable>
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void replayHomeTour().then(() => router.replace("/(tabs)"));
      }}
      style={{ flexDirection: "row", gap: 8, borderRadius: 16, padding: 16, alignItems: "center", justifyContent: "center", marginTop: 4, borderWidth: 1, borderColor: PEDIU.line }}
    >
      <MaterialIcons name="tour" size={20} color={PEDIU.ink} />
      <Text style={{ color: PEDIU.ink, fontWeight: "900" }}>Ver o tour do app de novo</Text>
    </Pressable>
    <Modal
      visible={assistantOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setAssistantOpen(false)}
      {...edgeModalProps}
    >
      {assistantOpen ? <AssistantChat audience={audience} onClose={() => setAssistantOpen(false)} /> : null}
    </Modal>
  </Page>;
}
