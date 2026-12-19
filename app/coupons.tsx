import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text, View } from "react-native";

import {
  Card,
  OutlineButton,
  Page,
  PrimaryButton,
  PEDIU,
  s,
} from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { useAppPreferences } from "@/lib/app-preferences";

function offerText(type: string, value: string, maxDiscount: string | null) {
  if (type === "percentage")
    return `${Number(value).toFixed(0)}% de desconto${maxDiscount ? ` até R$ ${Number(maxDiscount).toFixed(2).replace(".", ",")}` : ""}`;
  return `R$ ${Number(value).toFixed(2).replace(".", ",")} de desconto`;
}

function CouponCard({ title, code, notes }: { title: string; code: string; notes: string[] }) {
  const { theme } = useAppPreferences();
  return (
    <Card>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 11,
        }}
      >
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: theme.primarySoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialIcons
            name="confirmation-number"
            size={21}
            color={theme.primary}
          />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              color: theme.ink,
              fontSize: 16,
              fontWeight: "900",
            }}
          >
            {title}
          </Text>
          <Text style={s.muted}>
            Código:{" "}
            <Text style={{ color: theme.primary, fontWeight: "900" }}>
              {code}
            </Text>
          </Text>
          {notes.map((note) => (
            <Text key={note} style={s.muted}>
              {note}
            </Text>
          ))}
        </View>
      </View>
      <PrimaryButton
        title="Usar no pedido"
        onPress={() =>
          router.push({
            pathname: "/checkout",
            params: { coupon: code },
          })
        }
      />
    </Card>
  );
}

function validUntilNote(expiresAt: Date | string | null | undefined) {
  return expiresAt ? `Válido até ${new Date(expiresAt).toLocaleDateString("pt-BR")}` : "";
}

function minSubtotalNote(minSubtotal: string | number | null | undefined) {
  const min = Number(minSubtotal ?? 0);
  return min > 0 ? `Válido em pedidos a partir de R$ ${min.toFixed(2).replace(".", ",")}` : "";
}

export default function CouponsPage() {
  const { theme } = useAppPreferences();
  const { isAuthenticated } = useAuth();
  const coupons = trpc.pediu.coupons.available.useQuery();
  // The customer's own coupons (Clube Pediu) belong here too, not only in the Club (QA R3-40).
  const ownedCoupons = trpc.pediu.loyalty.coupons.useQuery(undefined, { enabled: isAuthenticated });
  const owned = ownedCoupons.data ?? [];
  const hasAny = Boolean(coupons.data?.length || owned.length);

  return (
    <Page title="Pediu Vantagens" eyebrow="BENEFÍCIOS">
      <View
        style={{
          backgroundColor: theme.deep,
          borderRadius: 24,
          padding: 20,
          gap: 7,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <MaterialIcons name="local-offer" size={22} color={theme.highlight} />
          <Text
            style={{
              color: theme.highlight,
              fontSize: 10,
              fontWeight: "900",
              letterSpacing: 1.1,
            }}
          >
            VANTAGENS REAIS
          </Text>
        </View>
        <Text style={{ color: theme.onDeep, fontSize: 22, fontWeight: "900" }}>
          Leve uma vantagem no próximo pedido.
        </Text>
        <Text style={{ color: "#BCD0D1", fontSize: 13, lineHeight: 19 }}>
          {hasAny
            ? "Os cupons abaixo valem no fechamento do pedido, com as regras de cada loja."
            : "Quando houver um cupom para você, ele aparece aqui e vale no fechamento do pedido."}
        </Text>
      </View>
      {owned.length ? (
        <View style={{ gap: 11 }}>
          <Text style={s.sectionTitle}>Seus cupons</Text>
          {owned.map((coupon) => (
            <CouponCard
              key={coupon.code}
              // Same rules as the public coupons: cap in the title, minimum in the notes (QA R4-19).
              title={offerText(coupon.type, coupon.value, coupon.maxDiscount)}
              code={coupon.code}
              notes={[
                minSubtotalNote(coupon.minSubtotal),
                validUntilNote(coupon.expiresAt) || "Vale no seu próximo pedido.",
              ].filter(Boolean)}
            />
          ))}
        </View>
      ) : null}
      {coupons.isLoading ? (
        <Card>
          <Text style={s.muted}>Buscando cupons ativos...</Text>
        </Card>
      ) : coupons.isError ? (
        <Card>
          <Text style={{ color: PEDIU.coral, fontSize: 12 }}>
            {coupons.error.message}
          </Text>
          <PrimaryButton
            title="Tentar novamente"
            onPress={() => void coupons.refetch()}
          />
        </Card>
      ) : coupons.data?.length ? (
        <View style={{ gap: 11 }}>
          {owned.length ? <Text style={s.sectionTitle}>Para todos</Text> : null}
          {coupons.data.map((coupon) => (
            <CouponCard
              key={coupon.id}
              title={offerText(coupon.type, coupon.value, coupon.maxDiscount)}
              code={coupon.code}
              notes={[minSubtotalNote(coupon.minSubtotal), validUntilNote(coupon.expiresAt)].filter(Boolean)}
            />
          ))}
        </View>
      ) : owned.length ? null : (
        <Card>
          <MaterialIcons name="redeem" size={26} color={theme.primary} />
          <Text style={s.sectionTitle}>Nenhuma vantagem ativa agora</Text>
          <Text style={s.muted}>
            Quando houver uma condição especial disponível, ela aparecerá aqui —
            sem promessa escondida.
          </Text>
        </Card>
      )}
      <OutlineButton
        title="Voltar para descobrir"
        onPress={() => router.replace("/")}
      />
    </Page>
  );
}
