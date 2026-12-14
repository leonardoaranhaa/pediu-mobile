import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { askToJoin } from "@/components/auth-prompt";
import { CourierProgressLine } from "@/components/courier-progress-line";
import { StoreSignupForm } from "@/components/store-signup-form";
import { SellerDock } from "@/components/seller-dock";
import { StoreTour } from "@/components/store-tour";
import { RefuseOrderSheet } from "@/components/refuse-order-sheet";
import { OrdersOfflineNotice } from "@/components/orders-offline-notice";
import { useAuth } from "@/hooks/use-auth";
import { useStoreOrderStatus } from "@/hooks/use-store-order-status";
import { trpc } from "@/lib/trpc";
import { useAppPreferences } from "@/lib/app-preferences";
import { courierIsAssigned, orderLinePrice, orderMoneyLines, STORE_SEARCHING_HINT, storeCourierLine } from "@/lib/order-copy";
import { sellerStoreStatus } from "@/lib/store-status";
import {
  Card,
  Field,
  Page,
  PrimaryButton,
  s,
  PEDIU,
} from "@/components/pediu-page";
import {
  OpsBadge,
  OpsButton,
  OpsCard,
  OpsHeader,
  OpsMetric,
  OpsOrderLines,
  OpsSectionTitle,
  OpsShell,
} from "@/components/pediu-ops-ui";

const nextStatus: Record<
  string,
  "Aceito" | "Preparando" | "Pronto" | "A caminho" | "Entregue" | undefined
> = {
  Pendente: "Aceito",
  Aceito: "Preparando",
  Preparando: "Pronto",
  Pronto: "A caminho",
  "A caminho": "Entregue",
};

function money(value: unknown) {
  return `R$ ${Number(value ?? 0)
    .toFixed(2)
    .replace(".", ",")}`;
}

function SellerOrderCard({
  order,
  onUpdate,
  onCancel,
  busy,
}: {
  order: {
    id: number;
    status: string;
    total: string;
    deliveryAddress: string | null;
    isFlash: number;
    tipAmount: string | null;
    couponCode?: string | null;
    discount?: string | null;
    fulfillmentMode: string | null;
    customerName?: string | null;
    paymentLabel?: string | null;
    courierStage?: string;
    courierName?: string | null;
    courierArrivedAt?: Date | string | null;
    lines?: Array<{
      productId: number;
      name: string;
      quantity: number;
      unitPrice: string;
      note: string | null;
    }>;
  };
  onUpdate: (status: NonNullable<(typeof nextStatus)[string]>) => void;
  /** Opens the refusal question (with a reason); nothing is cancelled on the tap. */
  onCancel: () => void;
  busy: boolean;
}) {
  const { theme } = useAppPreferences();
  const delivery = order.fulfillmentMode !== "pickup";
  const next =
    order.status === "Pronto"
      ? delivery
        ? undefined
        : ("Entregue" as const)
      : order.status === "A caminho"
        ? undefined
        : nextStatus[order.status];
  const isFlash = order.isFlash === 1;
  const isReady = order.status === "Pronto";
  // Once a courier took the ride the store follows it instead of calling again.
  const courierOnIt = delivery && courierIsAssigned(order.courierStage);
  // An offer is out: the call went by itself, so no "Chamar motoboy" next to "Procurando motoboy…" (QA R4-03).
  const searching = delivery && isReady && order.courierStage === "searching";
  const courierLine = delivery
    ? storeCourierLine(
        order.status === "A caminho" ? "to_customer" : order.courierStage,
        order.courierName,
      )
    : null;
  return (
    <OpsCard
      style={isFlash ? { borderColor: PEDIU.coral, borderWidth: 1.5 } : undefined}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={{
              fontFamily: "Fredoka",
              fontSize: 23,
              fontWeight: "900",
              color: PEDIU.ink,
            }}
          >
            Pedido #{order.id}
          </Text>
          <Text
            style={{ fontFamily: "Nunito", fontSize: 17, color: PEDIU.ink, fontWeight: "800" }}
          >
            {order.customerName?.trim() || "Cliente"}
          </Text>
          <Text
            style={{ fontFamily: "Nunito", fontSize: 17, color: PEDIU.muted }}
          >
            {order.deliveryAddress ?? "Endereço informado no pedido"}
          </Text>
        </View>
        <Text
          style={{
            fontFamily: "Fredoka",
            fontSize: 19,
            fontWeight: "900",
            color: PEDIU.ink,
          }}
        >
          {money(order.total)}
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        {isFlash ? <OpsBadge tone="primary">FLASH</OpsBadge> : null}
        <OpsBadge tone={isReady ? "accent" : "muted"}>{order.status}</OpsBadge>
        {order.fulfillmentMode === "pickup" ? (
          <OpsBadge tone="muted">RETIRADA</OpsBadge>
        ) : null}
      </View>
      <OpsOrderLines
        lines={[
          ...(order.lines ?? []).map(
            (line) =>
              `${line.quantity}× ${line.name}${line.note ? ` · ${line.note}` : ""} · ${orderLinePrice(line.quantity, line.unitPrice)}`,
          ),
          // Delivery, tip and coupon: the total adds up (QA R2-65, R3-59).
          ...orderMoneyLines(order),
          order.paymentLabel || "Pagamento a confirmar",
          isFlash ? "Entrega Flash" : "",
        ].filter(Boolean)}
      />
      <OpsButton
        title="Ver pedido"
        variant="ghost"
        onPress={() => router.push("/seller/orders")}
      />
      {courierLine && (courierOnIt || order.status === "A caminho") ? (
        <CourierProgressLine
          line={courierLine}
          at={order.courierStage === "at_store" ? order.courierArrivedAt : null}
        />
      ) : null}
      {courierLine && isReady && !courierOnIt ? (
        <Text style={{ fontFamily: "Nunito", color: theme.muted }}>
          {searching ? `${courierLine} ${STORE_SEARCHING_HINT}` : courierLine}
        </Text>
      ) : null}
      {next || (isReady && delivery && !courierOnIt && !searching) ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <OpsButton
            title={
              order.status === "Pendente"
                ? "Aceitar"
                : order.status === "Preparando"
                  ? "Marcar como pronto"
                  : isReady && delivery
                    ? "Chamar motoboy"
                    : isReady
                      ? "Liberar retirada"
                      : "Avançar"
            }
            onPress={() => {
              if (isReady && delivery) {
                router.push({
                  pathname: "/seller/delivery",
                  params: { orderId: String(order.id) },
                });
                return;
              }
              if (next) onUpdate(next);
            }}
            disabled={busy}
            style={{ flex: 1 }}
          />
          {order.status === "Pendente" ? (
            <OpsButton
              title="Recusar"
              variant="outline"
              onPress={onCancel}
              disabled={busy}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      ) : null}
      {order.status === "A caminho" ? (
        <Text style={{ fontFamily: "Nunito", color: PEDIU.muted }}>
          O motoboy conclui esta entrega na central dele.
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <OpsButton
          title="Acompanhar"
          variant="ghost"
          onPress={() =>
            router.push({
              pathname: "/order/track",
              params: { orderId: String(order.id) },
            })
          }
          style={{ flex: 1 }}
        />
        {order.status === "Pronto" || order.status === "A caminho" ? (
          <OpsButton
            title="Operar entrega"
            variant="ghost"
            onPress={() =>
              router.push({
                pathname: "/seller/delivery",
                params: { orderId: String(order.id) },
              } as never)
            }
            style={{ flex: 1 }}
          />
        ) : null}
      </View>
    </OpsCard>
  );
}

export default function SellerHomePage() {
  const { user, isAuthenticated, refresh } = useAuth();
  const { theme } = useAppPreferences();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [pixKey, setPixKey] = useState("");
  const store = trpc.pediu.stores.mine.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchInterval: 15_000,
  });
  const orders = trpc.pediu.orders.storeMine.useQuery(undefined, {
    enabled: Boolean(store.data?.id),
    refetchInterval: 8_000,
  });
  const createStore = trpc.pediu.stores.create.useMutation({
    onSuccess: async () => {
      await refresh();
      await store.refetch();
    },
  });
  const updateStore = trpc.pediu.stores.update.useMutation({
    onSuccess: () => void store.refetch(),
  });
  // Offline it says so and nothing runs later by itself (QA R3-10).
  const updateOrderStatus = useStoreOrderStatus({ onChanged: () => void orders.refetch() });
  const [refusing, setRefusing] = useState<{ id: number; customerName?: string | null } | null>(null);
  const orderRows = useMemo(() => orders.data ?? [], [orders.data]);
  const pending = useMemo(
    () =>
      orderRows.filter((order) =>
        ["Pendente", "Aceito"].includes(order.status),
      ),
    [orderRows],
  );
  const cooking = useMemo(
    () => orderRows.filter((order) => order.status === "Preparando"),
    [orderRows],
  );
  const counter = useMemo(
    () =>
      orderRows.filter((order) =>
        ["Pronto", "A caminho"].includes(order.status),
      ),
    [orderRows],
  );
  const sales = useMemo(
    () =>
      orderRows.reduce((total, order) => total + Number(order.total ?? 0), 0),
    [orderRows],
  );

  if (!isAuthenticated) {
    return (
      <Page title="Minha loja" eyebrow="PAINEL DA LOJA">
        <Card>
          <Text style={s.sectionTitle}>Entre para começar a vender</Text>
          <Text style={s.muted}>
            A criação da loja e os pedidos ficam vinculados à sua conta segura.
          </Text>
          <PrimaryButton
            title="Criar conta ou entrar"
            onPress={() =>
              askToJoin({
                action: "seller",
                role: "merchant",
                returnTo: "/seller",
              })
            }
          />
        </Card>
      </Page>
    );
  }

  const roles = new Set(user?.roles ?? []);
  const canSell =
    user?.role === "merchant" ||
    user?.role === "admin" ||
    roles.has("merchant") ||
    roles.has("admin");
  if (!canSell) {
    return (
      <Page title="Minha loja" eyebrow="SUA CONTA">
        <Card>
          <Text style={s.sectionTitle}>Esta conta não é de loja</Text>
          <Text style={s.muted}>
            Para vender, crie uma conta de lojista. Cada conta tem um papel só.
          </Text>
        </Card>
      </Page>
    );
  }

  if (store.isLoading) {
    return (
      <Page title="Minha loja" eyebrow="PAINEL DA LOJA">
        <ActivityIndicator color={theme.primary} />
      </Page>
    );
  }

  if (!store.data) {
    return (
      <Page title="Criar minha loja" eyebrow="COMECE A VENDER">
        <Card>
          <Text style={s.sectionTitle}>Cadastre seu negócio local</Text>
          <Text style={s.muted}>
            Depois de enviar, o Pediu confere os dados da loja. Ela aparece para os
            clientes quando for aprovada e, enquanto isso, você já pode montar o cardápio.
          </Text>
          <StoreSignupForm onCreated={() => void store.refetch()} />
        </Card>
      </Page>
    );
  }

  const storeStatus = sellerStoreStatus(store.data);
  return (
    <OpsShell
      dock={<SellerDock active="home" />}
    >
      {user?.id ? <StoreTour userId={user.id} storeName={store.data.name} /> : null}
      <OrdersOfflineNotice query={orders} />
      <RefuseOrderSheet
        order={refusing}
        busy={updateOrderStatus.isPending}
        onClose={() => setRefusing(null)}
        onConfirm={(reason) => {
          if (!refusing) return;
          updateOrderStatus.mutate(
            { orderId: refusing.id, status: "Cancelado", reason },
            { onSuccess: () => setRefusing(null) },
          );
        }}
      />
      <OpsHeader
        eyebrow="LOJISTA"
        title={store.data.name}
        subtitle={`Cozinha · ${store.data.address ?? "operação local"}`}
        status={storeStatus.label}
        statusIcon="storefront"
        statusTone={storeStatus.tone}
        statusSwitch={{ label: "Loja aberta", checked: storeStatus.label === "Aberta" }}
        onStatusPress={
          storeStatus.canToggle
            ? () => updateStore.mutate({ isOpen: !Boolean(store.data?.isOpen) })
            : undefined
        }
      />
      {store.data.approvalStatus === "pending" ? (
        <OpsCard>
          <Text style={{ color: theme.ink, fontFamily: "Fredoka", fontSize: 20, fontWeight: "900" }}>
            Sua loja está em análise
          </Text>
          <Text style={s.muted}>
            Ela aparece para os clientes depois da aprovação. Enquanto isso, você já pode montar o cardápio.
          </Text>
        </OpsCard>
      ) : null}
      {store.data.approvalStatus === "rejected" ? (
        <OpsCard>
          <Text style={{ color: theme.ink, fontFamily: "Fredoka", fontSize: 20, fontWeight: "900" }}>
            Não foi possível aprovar a loja nesta análise
          </Text>
          {store.data.reviewReason ? (
            <Text style={[s.body, { fontWeight: "800" }]}>Motivo: {store.data.reviewReason}</Text>
          ) : null}
          <Text style={s.muted}>
            {store.data.reviewReason
              ? "Corrija o que a equipe pediu e fale com o suporte do Pediu para uma nova análise."
              : "Fale com o Pediu se precisar de ajuda."}
          </Text>
        </OpsCard>
      ) : null}
      {store.data.paused ? (
        <OpsCard>
          <Text style={{ color: theme.ink, fontFamily: "Fredoka", fontSize: 20, fontWeight: "900" }}>
            {store.data.pauseMessage ?? "Fechada no momento"}
          </Text>
          <Text style={s.muted}>Os clientes veem a loja, mas não conseguem pedir até ela voltar.</Text>
        </OpsCard>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        <OpsMetric value={pending.length} label="na fila" />
        <OpsMetric value={cooking.length} label="no fogo" />
        <OpsMetric value={money(sales)} label="vendas" dark />
      </View>
      <OpsSectionTitle title="Na fila" count={pending.length} />
      {pending.length ? (
        pending.map((order) => (
          <SellerOrderCard
            key={order.id}
            order={order}
            busy={updateOrderStatus.isPending}
            onUpdate={(status) =>
              updateOrderStatus.mutate({ orderId: order.id, status })
            }
            onCancel={() => setRefusing({ id: order.id, customerName: order.customerName })}
          />
        ))
      ) : (
        <OpsCard>
          <Text style={s.muted}>Nenhum pedido aguardando aceite.</Text>
          <OpsButton
            title="Abrir catálogo"
            onPress={() => router.push("/seller/catalog")}
          />
        </OpsCard>
      )}
      <OpsSectionTitle title="No fogo" count={cooking.length} />
      {cooking.length ? (
        cooking.map((order) => (
          <SellerOrderCard
            key={order.id}
            order={order}
            busy={updateOrderStatus.isPending}
            onUpdate={(status) =>
              updateOrderStatus.mutate({ orderId: order.id, status })
            }
            onCancel={() => setRefusing({ id: order.id, customerName: order.customerName })}
          />
        ))
      ) : (
        <OpsCard>
          <Text style={s.muted}>A cozinha está livre neste momento.</Text>
        </OpsCard>
      )}
      <OpsSectionTitle title="Na bancada" count={counter.length} />
      {counter.length ? (
        counter.map((order) => (
          <SellerOrderCard
            key={order.id}
            order={order}
            busy={updateOrderStatus.isPending}
            onUpdate={(status) =>
              updateOrderStatus.mutate({ orderId: order.id, status })
            }
            onCancel={() => setRefusing({ id: order.id, customerName: order.customerName })}
          />
        ))
      ) : (
        <OpsCard>
          <Text style={s.muted}>
            Pedidos prontos para retirada ou entrega aparecem aqui.
          </Text>
        </OpsCard>
      )}
      {orders.isError ? (
        <Text style={{ color: theme.primary, fontFamily: "Nunito" }}>
          {orders.error.message}
        </Text>
      ) : null}
      <OpsSectionTitle title="Mais operação" />
      <OpsCard>
        <OpsButton
          title="Gerenciar catálogo"
          variant="ghost"
          onPress={() => router.push("/seller/catalog")}
        />
        <OpsButton
          title="Gerenciar entregas"
          variant="ghost"
          onPress={() => router.push("/seller/delivery")}
        />
        <OpsButton
          title="Anúncios com IA"
          variant="ghost"
          onPress={() => router.push("/seller/ads")}
        />
        <OpsButton
          title="Avaliações dos clientes"
          variant="ghost"
          onPress={() => router.push("/seller/reviews" as never)}
        />
        <OpsButton
          title="Configurações da loja"
          variant="ghost"
          onPress={() => router.push("/seller/settings")}
        />
        <OpsButton
          title="Minha conta"
          variant="ghost"
          onPress={() => router.push("/account/profile")}
        />
      </OpsCard>
    </OpsShell>
  );
}
