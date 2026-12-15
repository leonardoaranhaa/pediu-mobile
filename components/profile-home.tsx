import { router } from "expo-router";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { DeleteAccount } from "@/components/delete-account";
import { Pressable as PediuPressable } from "@/components/pressable";
import { OutlineButton, PEDIU, PrimaryButton, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { confirmSignOut } from "@/lib/confirm";
import { trpc } from "@/lib/trpc";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{title}</Text>
      {children}
    </View>
  );
}

export function ProfileHome() {
  const { user, isAuthenticated, logout } = useAuth();
  const roles = new Set(user?.roles ?? []);
  const isAdmin = user?.role === "admin" || roles.has("admin");
  const isMerchant = user?.role === "merchant" || roles.has("merchant");
  const isCourier = user?.role === "courier" || roles.has("courier");
  const isCustomer = roles.has("customer") || (!isMerchant && !isCourier && !isAdmin);
  const store = trpc.pediu.stores.mine.useQuery(undefined, {
    enabled: isAuthenticated && isMerchant,
  });
  const courier = trpc.pediu.courier.profile.mine.useQuery(undefined, {
    enabled: isAuthenticated && isCourier,
  });
  const courierStatus =
    courier.data?.status === "approved"
      ? "Aprovado para receber entregas"
      : courier.data?.status === "pending"
        ? "Cadastro em análise"
        : courier.data?.status === "rejected"
          ? "Cadastro não aprovado"
          : courier.data?.status === "suspended"
            ? "Entregas pausadas"
            : null;
  const roleLabel = isAdmin
    ? "Administração"
    : isMerchant
      ? "Loja"
      : isCourier
        ? "Entregas"
        : "Cliente";

  if (!isAuthenticated) {
    return (
      <View style={{ gap: 14, paddingTop: 8 }}>
        <View style={{ alignItems: "center", gap: 10 }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: PEDIU.coralSoft, alignItems: "center", justifyContent: "center" }}>
            <MaterialIcons name="receipt-long" size={34} color={PEDIU.coral} />
          </View>
          <Text style={[s.sectionTitle, { textAlign: "center", fontSize: 22 }]}>Entre para acompanhar seus pedidos</Text>
          <Text style={[s.muted, { textAlign: "center" }]}>
            As lojas ficam abertas para olhar. A conta guarda seus pedidos e o endereço de entrega.
          </Text>
        </View>
        <PrimaryButton title="Entrar" onPress={() => router.push("/login")} />
        <OutlineButton title="Criar conta" onPress={() => router.push("/register")} />
        {/* Colors and dark mode work without an account too (QA R2-60). */}
        <Row icon="palette" title="Aparência" subtitle="Cores e modo escuro" onPress={() => router.push("/account/settings")} />
        <Row icon="help-outline" title="Ajuda" subtitle="Dúvidas, suporte e o assistente" onPress={() => router.push("/help")} />
        <Row icon="description" title="Termos" subtitle="Uso do Pediu e privacidade" onPress={() => router.push("/account/privacy")} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={{ backgroundColor: PEDIU.deep, borderRadius: 24, padding: 18, gap: 4 }}>
        <Text style={{ color: PEDIU.white, fontSize: 22, fontWeight: "900" }}>{user?.name?.trim() || "Sua conta"}</Text>
        <Text style={{ color: "#F3E6D8", fontSize: 14 }}>{user?.email || "E-mail não informado"}</Text>
        {isAdmin ? (
          // The role line of an admin is the way into the team panel, not a label that looks tappable.
          <PediuPressable
            onPress={() => router.push("/admin")}
            accessibilityLabel="Abrir o Painel do Pediu"
            style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }}
          >
            <MaterialIcons name="admin-panel-settings" size={18} color="#F6C445" />
            <Text style={{ color: "#F6C445", fontSize: 14, fontWeight: "800" }}>Abrir o Painel do Pediu</Text>
            <MaterialIcons name="chevron-right" size={18} color="#F6C445" />
          </PediuPressable>
        ) : (
          <Text style={{ color: "#F3E6D8", fontSize: 13 }}>{roleLabel}</Text>
        )}
      </View>

      {isCustomer && !isMerchant && !isCourier ? (
        <Section title="CLIENTE">
          <Row icon="receipt-long" title="Meus pedidos" subtitle="Acompanhe o que você pediu" onPress={() => router.push("/orders")} />
          <Row icon="location-on" title="Endereços" subtitle="Onde a entrega chega" onPress={() => router.push("/account/addresses")} />
          <Row icon="credit-card" title="Pagamentos" subtitle="Como você prefere pagar" onPress={() => router.push("/account/payment-methods")} />
          {/* Coupons and the Club had no way in except a banner (QA R2-67). */}
          <Row icon="workspace-premium" title="Clube Pediu" subtitle="Seus pontos e os cupons do Clube" onPress={() => router.push("/club")} />
          <Row icon="local-offer" title="Cupons e vantagens" subtitle="Descontos que valem no seu pedido" onPress={() => router.push("/coupons")} />
        </Section>
      ) : null}

      {isMerchant ? (
        <Section title="MINHA LOJA">
          <Row icon="storefront" title="Painel da loja" subtitle={store.data?.name || "Sua vitrine"} onPress={() => router.push("/seller")} />
          <Row icon="restaurant-menu" title="Cardápio" subtitle="Produtos e preços" onPress={() => router.push("/seller/catalog")} />
          <Row icon="receipt-long" title="Pedidos da loja" subtitle="O que chegou para preparar" onPress={() => router.push("/seller/orders")} />
          <Row icon="schedule" title="Horários e entrega" subtitle="Quando a loja atende" onPress={() => router.push("/seller/settings")} />
        </Section>
      ) : null}

      {isCourier ? (
        <Section title="ENTREGADOR">
          <Row icon="two-wheeler" title="Central do entregador" subtitle={courierStatus || "Seu cadastro"} onPress={() => router.push("/courier")} />
          <Row icon="local-shipping" title="Ofertas e ganhos" subtitle="Entregas disponíveis e o que você já fez" onPress={() => router.push("/courier")} />
        </Section>
      ) : null}

      {isAdmin ? (
        <Section title="ADMINISTRAÇÃO">
          <Row icon="admin-panel-settings" title="Painel do Pediu" subtitle="Pedidos, lojas, pagamentos e pessoas" onPress={() => router.push("/admin")} />
        </Section>
      ) : null}

      <Section title="CONTA">
        <Row icon="person" title="Dados pessoais" subtitle="Nome e contato" onPress={() => router.push("/account/personal")} />
        <Row icon="lock-outline" title="Trocar senha" subtitle="Use uma senha que só você sabe" onPress={() => router.push("/account/password")} />
        <Row icon="notifications" title="Notificações" subtitle="Avisos de pedido e entrega" onPress={() => router.push("/account/notifications")} />
        <Row icon="palette" title="Aparência" subtitle="Cores e modo escuro" onPress={() => router.push("/account/settings")} />
      </Section>

      <Section title="AJUDA E PRIVACIDADE">
        <Row icon="help-outline" title="Ajuda" subtitle="Dúvidas, suporte e o assistente" onPress={() => router.push("/help")} />
        <Row icon="description" title="Termos e privacidade" subtitle="Uso do Pediu e seus dados (LGPD)" onPress={() => router.push("/account/privacy")} />
      </Section>

      <OutlineButton
        title="Sair da conta"
        onPress={() =>
          void confirmSignOut().then((confirmed) => {
            if (confirmed) void logout();
          })
        }
      />
      <DeleteAccount />
    </View>
  );
}
