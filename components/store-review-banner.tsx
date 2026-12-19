import { Text, View } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { PEDIU } from "@/components/pediu-page";

export function StoreReviewBanner() {
  const { user } = useAuth();
  const isSeller = user?.role === "merchant" || user?.role === "admin";
  const store = trpc.pediu.stores.mine.useQuery(undefined, { enabled: isSeller });
  const status = store.data?.approvalStatus;
  if (status !== "pending" && status !== "rejected") return null;
  const pending = status === "pending";
  return (
    <View
      style={{
        backgroundColor: pending ? "#FFF3C4" : "#FDE8EA",
        borderRadius: 16,
        padding: 14,
        gap: 4,
      }}
    >
      <Text style={{ color: PEDIU.ink, fontSize: 16, fontWeight: "900" }}>
        {pending ? "Sua loja está em análise" : "Sua loja foi reprovada"}
      </Text>
      <Text style={{ color: PEDIU.ink, fontSize: 13, lineHeight: 18 }}>
        {pending
          ? "Os clientes ainda não veem a loja. Quando a análise terminar, este aviso sai daqui e, com as notificações ligadas, você recebe um aviso no celular."
          : store.data?.reviewReason
            ? "Corrija o que a equipe pediu e fale com o suporte do Pediu para uma nova análise."
            : "Fale com o suporte do Pediu para entender o que precisa mudar."}
      </Text>
      {!pending && store.data?.reviewReason ? (
        <Text style={{ color: PEDIU.ink, fontSize: 13, lineHeight: 18, fontWeight: "800" }}>
          Motivo: {store.data.reviewReason}
        </Text>
      ) : null}
    </View>
  );
}
