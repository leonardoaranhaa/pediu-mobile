import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { trpc } from "@/lib/trpc";

const STEPS = [
  { title: "Sua loja já está no mapa.", body: "O nome fantasia é o que o cliente vê.", tab: "Início" },
  { title: "O cardápio mora aqui.", body: "Cadastre o primeiro produto na aba Cardápio.", tab: "Cardápio" },
  { title: "Pedido novo cai aqui e o celular avisa.", body: "A fila de pedidos avisa enquanto o aplicativo estiver aberto.", tab: "Pedidos" },
  { title: "Anúncio fica aqui e gasta créditos da loja.", body: "Cada imagem usa um crédito. Publicar no Explorar não gasta outro.", tab: "Anúncios" },
  { title: "Horário, pausa, raio e PIX ficam em Ajustes.", body: "É lá que a entrega e o recebimento se acertam.", tab: "Ajustes" },
];

export function StoreTour({
  userId,
  storeName,
  productCount = 0,
}: {
  userId: number;
  storeName: string;
  productCount?: number;
}) {
  const [step, setStep] = useState<number | null>(null);
  const key = `pediu:store-tour:${userId}`;
  const tour = trpc.pediu.account.profile.tour.mine.useQuery();
  // Same cached query the review banner uses: the tour only makes sense once
  // the store is approved and really is on the map.
  const store = trpc.pediu.stores.mine.useQuery();
  const approved = store.data?.approvalStatus === "approved";
  const complete = trpc.pediu.account.profile.tour.complete.useMutation();

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(key).then((value) => {
      if (!active) return;
      if (value === "done" || tour.data?.storeTourDone) {
        setStep(null);
        if (tour.data?.storeTourDone) void AsyncStorage.setItem(key, "done");
        return;
      }
      if (tour.isSuccess || tour.isError) setStep(0);
    });
    return () => {
      active = false;
    };
  }, [key, tour.data?.storeTourDone, tour.isError, tour.isSuccess]);

  const finish = () => {
    setStep(null);
    void AsyncStorage.setItem(key, "done");
    complete.mutate();
  };

  if (step === null || !approved) return null;
  const current = STEPS[step];
  return (
    <View
      style={{
        backgroundColor: "#1C140F",
        borderRadius: 20,
        padding: 16,
        gap: 8,
      }}
    >
      <Text style={{ color: "#F6C445", fontWeight: "800", fontSize: 12 }}>
        PASSO {step + 1} DE 5 · {storeName}
      </Text>
      <Text style={{ color: "#FFF8F2", fontSize: 18, fontWeight: "900" }}>{current.title}</Text>
      <Text style={{ color: "#F3E6D8", fontSize: 14 }}>
        {step === 1 && productCount > 0
          ? "Seus produtos já estão no cardápio. Preço, foto e disponibilidade ficam na aba Cardápio."
          : current.body}
      </Text>
      <View style={{ flexDirection: "row", gap: 16, marginTop: 4 }}>
        <Pressable onPress={finish} accessibilityLabel="Pular apresentação" style={TOUR_BUTTON}>
          <Text style={{ color: "#F3E6D8", fontWeight: "700" }}>Pular</Text>
        </Pressable>
        <Pressable onPress={() => (step === STEPS.length - 1 ? finish() : setStep(step + 1))} style={TOUR_BUTTON}>
          <Text style={{ color: "#F6C445", fontWeight: "800" }}>
            {step === STEPS.length - 1 ? "Concluir" : "Próximo"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

// 48dp targets; the negative margin keeps the card as compact as before.
const TOUR_BUTTON = { minWidth: 48, minHeight: 48, marginVertical: -12, justifyContent: "center" as const };
