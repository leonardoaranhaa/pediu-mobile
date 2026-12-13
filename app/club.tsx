import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Text, View } from "react-native";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, OutlineButton, Page, PEDIU, PrimaryButton, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import { useCart } from "@/providers/cart-provider";
import { router } from "expo-router";
import { trpc } from "@/lib/trpc";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";
import { canCopyText, copyText } from "@/lib/copy-text";

const PERKS = [
  { title: "Pontos em todo pedido", body: "R$ 1 vira 1 ponto após entrega. No Prata, 1,2×." },
  { title: "Flash na frente", body: "Pedidos Flash elegíveis ganham prioridade na moto." },
  { title: "Resgate em cupom", body: "100 pontos viram R$ 5 de desconto no próximo pedido." },
  { title: "Mercado relâmpago", body: "Compras de mercado têm um prazo próprio de entrega." },
];

function money(value: string | number) {
  return `R$ ${Number(value).toFixed(2).replace(".", ",")}`;
}

function discountText(type: string, value: string, maxDiscount?: string | null) {
  return type === "percentage"
    ? `${Number(value)}% de desconto${maxDiscount ? ` até ${money(maxDiscount)}` : ""}`
    : `${money(value)} de desconto`;
}

/** "Em pedidos a partir de R$ 60,00. Vale até 10/12." (QA R3-39) */
function couponTerms(coupon: { minSubtotal?: string | null; expiresAt?: Date | string | null }) {
  const minimum = Number(coupon.minSubtotal ?? 0);
  return [
    minimum > 0 ? `Em pedidos a partir de ${money(minimum)} em produtos.` : "",
    validUntil(coupon.expiresAt),
  ]
    .filter(Boolean)
    .join(" ");
}

function validUntil(expiresAt: Date | string | null | undefined) {
  return expiresAt
    ? `Vale até ${new Date(expiresAt).toLocaleDateString("pt-BR")}.`
    : "";
}

/** Points a redeem costs (100 points = R$ 5). */
const REDEEM_POINTS = 100;

function ClubCoupon({
  heading,
  code,
  detail,
  cartHasItems,
}: {
  heading: string;
  code: string;
  detail: string;
  cartHasItems: boolean;
}) {
  const { theme } = useAppPreferences();
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const copyCode = async () => {
    setCopy((await copyText(code)) ? "done" : "failed");
  };
  return (
    <Card>
      <Text style={s.rowTitle}>{heading}</Text>
      <Text
        selectable
        accessibilityLabel={`Código do cupom: ${code.split("").join(" ")}`}
        style={[
          styles.code,
          // Codes issued before the short format are about 30 characters long.
          code.length > 16 ? styles.longCode : null,
          { color: theme.text, backgroundColor: theme.canvas, borderColor: theme.line },
        ]}
      >
        {code}
      </Text>
      <Text style={s.muted}>{detail}</Text>
      {canCopyText() ? (
        <OutlineButton
          title={copy === "done" ? "Código copiado" : "Copiar código"}
          onPress={() => void copyCode()}
        />
      ) : (
        <Text style={[styles.hint, { color: theme.muted }]}>
          Toque e segure o código para copiar.
        </Text>
      )}
      {copy === "failed" ? (
        // The browser refused the copy: say how to do it by hand, right here.
        <Text accessibilityLiveRegion="polite" style={[styles.hint, styles.copyFailed, { color: theme.text, borderColor: theme.line }]}>
          Este navegador não deixou copiar. Selecione o código acima (toque e segure, ou clique duas vezes) e copie. Ou toque em Usar no pedido.
        </Text>
      ) : null}
      {cartHasItems ? (
        <PrimaryButton
          title="Usar no pedido"
          onPress={() => router.push({ pathname: "/checkout", params: { coupon: code } })}
        />
      ) : (
        <Text style={[styles.hint, { color: theme.muted }]}>
          Monte sua sacola e use o código ao finalizar o pedido.
        </Text>
      )}
    </Card>
  );
}

export default function ClubScreen() {
  const { isAuthenticated } = useAuth();
  const { theme } = useAppPreferences();
  const { items } = useCart();
  const loyalty = trpc.pediu.loyalty.me.useQuery(undefined, { enabled: isAuthenticated, staleTime: 20_000 });
  const ownedCoupons = trpc.pediu.loyalty.coupons.useQuery(undefined, { enabled: isAuthenticated });
  const redeem = trpc.pediu.loyalty.redeem.useMutation({
    onSuccess: async () => {
      await Promise.all([loyalty.refetch(), ownedCoupons.refetch()]);
    },
  });

  const points = loyalty.data?.points ?? 0;
  const tierLabel = loyalty.data?.tierLabel ?? "Bronze";
  const progress = Math.round((loyalty.data?.progress ?? 0) * 100);
  const nextHint = loyalty.data?.nextTierLabel
    ? `Faltam ${loyalty.data.pointsToNextTier} pts para ${loyalty.data.nextTierLabel}`
    : "Você está no topo do Clube";
  const newCode = redeem.data?.couponCode ?? null;
  const newCoupon = ownedCoupons.data?.find((coupon) => coupon.code === newCode);
  const savedCoupons = (ownedCoupons.data ?? []).filter((coupon) => coupon.code !== newCode);

  return (
    <Page title="Clube Pediu" eyebrow="FIDELIDADE">
      <View style={styles.hero}>
        <Text style={styles.kicker}>
          <MaterialIcons name="bolt" size={14} color={THEMED_TOKENS.accent} /> Clube Pediu · {tierLabel}
        </Text>
        <Text style={styles.points}>{isAuthenticated ? points : "—"}</Text>
        <Text style={styles.pointsLabel}>
          {isAuthenticated ? "pontos do Clube" : "entre para ver seus pontos"}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${isAuthenticated ? Math.max(8, progress) : 8}%` }]} />
        </View>
        <Text style={styles.progressHint}>{isAuthenticated ? nextHint : "Entre para acompanhar seu progresso."}</Text>
      </View>

      <View style={styles.stats}>
        <Card style={styles.stat}>
          <Text style={[styles.statLabel, { color: theme.muted }]}>Pontos acumulados</Text>
          <Text style={[styles.statValue, { color: theme.text }]}>{loyalty.data?.lifetimePoints ?? "—"}</Text>
          <Text style={[styles.statHint, { color: theme.muted }]}>Tudo o que você já ganhou. Define seu nível.</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={[styles.statLabel, { color: theme.muted }]}>Troca</Text>
          <Text style={[styles.statValue, { color: theme.text }]}>R$ 5</Text>
          <Text style={[styles.statHint, { color: theme.muted }]}>de desconto a cada 100 pontos.</Text>
        </Card>
      </View>

      <Text style={s.sectionTitle}>Vantagens</Text>
      {PERKS.map((perk) => (
        <Card key={perk.title}>
          <Text style={s.rowTitle}>{perk.title}</Text>
          <Text style={s.muted}>{perk.body}</Text>
        </Card>
      ))}

      {!isAuthenticated ? (
        <EmptyState
          icon="workspace-premium"
          title="Entre para acumular pontos"
          body="O Clube usa a sua conta. Os pontos entram depois que a entrega é confirmada."
          actionLabel="Ir ao perfil"
          onAction={() => router.replace("/")}
        />
      ) : (
        <>
          <PrimaryButton
            title={redeem.isPending ? "Resgatando…" : "Resgatar 100 pts (R$ 5)"}
            disabled={redeem.isPending || points < REDEEM_POINTS}
            onPress={() =>
              redeem.mutate({
                blocks: 1,
                idempotencyKey: `redeem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              })
            }
          />
          {points < REDEEM_POINTS && loyalty.data ? (
            // Says why the button is off instead of a silent faded button (QA R2-66).
            <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: theme.text, textAlign: "center" }]}>
              Faltam {REDEEM_POINTS - points} pts para o resgate. Os pontos entram depois que cada pedido é entregue.
            </Text>
          ) : null}
          {newCode && redeem.data ? (
            <ClubCoupon
              heading="Cupom gerado"
              code={newCode}
              detail={`${money(redeem.data.creditAmount)} de desconto no seu próximo pedido. ${validUntil(newCoupon?.expiresAt)}`.trim()}
              cartHasItems={items.length > 0}
            />
          ) : null}
          {redeem.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{redeem.error.message}</Text> : null}
          {savedCoupons.length ? (
            <>
              <Text style={s.sectionTitle}>Seus cupons</Text>
              {savedCoupons.map((coupon) => (
                <ClubCoupon
                  key={coupon.code}
                  heading={discountText(coupon.type, coupon.value, coupon.maxDiscount)}
                  code={coupon.code}
                  detail={couponTerms(coupon) || "Vale no seu próximo pedido."}
                  cartHasItems={items.length > 0}
                />
              ))}
            </>
          ) : null}
          <PrimaryButton title="Ver Mercado Flash" onPress={() => router.push("/market")} />
        </>
      )}
    </Page>
  );
}

const styles = themedStyleSheet(() => ({
  hero: {
    backgroundColor: THEMED_TOKENS.ink,
    borderRadius: 28,
    padding: 20,
    gap: 8,
  },
  kicker: { color: THEMED_TOKENS.accent, fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  points: { color: THEMED_TOKENS.white, fontSize: 48, fontWeight: "900", letterSpacing: -1.5, marginTop: 4 },
  pointsLabel: { color: "rgba(255,244,232,0.65)", fontSize: 13 },
  track: { height: 8, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.15)", overflow: "hidden", marginTop: 8 },
  fill: { height: 8, backgroundColor: THEMED_TOKENS.accent, borderRadius: 999 },
  progressHint: { color: "rgba(255,244,232,0.55)", fontSize: 11, marginTop: 4 },
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, gap: 4 },
  statLabel: { color: THEMED_TOKENS.muted, fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  statValue: { color: THEMED_TOKENS.text, fontSize: 22, fontWeight: "900" },
  statHint: { fontSize: 12, lineHeight: 16 },
  code: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1.5,
    textAlign: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  longCode: { fontSize: 15, letterSpacing: 0.5 },
  hint: { fontSize: 12, lineHeight: 17 },
  copyFailed: { fontSize: 13, lineHeight: 18, borderWidth: 1, borderRadius: 12, padding: 10 },
}));
