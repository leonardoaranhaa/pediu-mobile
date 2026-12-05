// Relative on purpose: vitest resolves this file without the "@/" alias.
import { COURIER_AT_STORE_EVENT } from "../shared/pilot-ops";

export type CustomerOrderStatus =
  | "Pendente"
  | "Aceito"
  | "Preparando"
  | "Pronto"
  | "A caminho"
  | "Entregue"
  | "Cancelado";

export const ORDER_STATUS_COPY: Record<
  CustomerOrderStatus,
  { label: string; detail: string }
> = {
  Pendente: {
    label: "Pedido recebido",
    detail: "A loja recebeu seu pedido e vai confirmar os próximos passos.",
  },
  Aceito: {
    label: "Pedido aceito",
    detail: "A loja confirmou o pedido e está se organizando para preparar.",
  },
  Preparando: {
    label: "Em preparo",
    detail: "A loja está preparando tudo com cuidado.",
  },
  Pronto: {
    label: "Pronto para sair",
    detail: "Seu pedido está pronto e aguardando retirada ou saída para entrega.",
  },
  "A caminho": {
    label: "A caminho",
    detail: "Seu pedido saiu para entrega. Acompanhe a última atualização abaixo.",
  },
  Entregue: {
    label: "Pedido entregue",
    detail: "Tudo certo: o pedido foi marcado como entregue.",
  },
  Cancelado: {
    label: "Pedido cancelado",
    detail: "Este pedido não seguirá para preparo ou entrega.",
  },
};

export function orderStatusCopy(status: string) {
  return ORDER_STATUS_COPY[status as CustomerOrderStatus] ?? {
    label: status,
    detail: "O pedido recebeu uma atualização da loja.",
  };
}

export function paymentStatusLabel(status: string) {
  switch (status) {
    case "paid":
      return "confirmado";
    case "failed":
      return "não aprovado";
    case "cancelled":
      return "cancelado";
    default:
      return "aguardando confirmação";
  }
}

/**
 * How often the tracking screen asks for news. Fast while the order is moving
 * (there is no push to this screen), slower before the first answer, and not
 * at all once it is delivered or cancelled.
 */
export function trackRefreshMs(status: string | null | undefined): number | false {
  if (status === "Entregue" || status === "Cancelado") return false;
  if (!status) return 5000;
  return 2500;
}

export function trackingEventLabel(eventType: string) {
  if (eventType === COURIER_AT_STORE_EVENT) return "O motoboy chegou na loja";
  return orderStatusCopy(eventType).label;
}

/**
 * "Motoboy Carlos Lima" for a person's name (two words at most). A name that
 * already says what the person is, such as "Motoboy 1", stays as it is.
 */
export function courierDisplayName(name: string | null | undefined): string {
  const clean = (name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) return "Motoboy";
  if (/^(motoboy|entregador|entregadora)(\s|$)/i.test(clean)) return clean;
  return `Motoboy ${clean.split(" ").slice(0, 2).join(" ")}`;
}

/**
 * True once a courier has the ride: from the accepted offer to the delivery.
 * From then on the store must not be offered to call another courier.
 */
export function courierIsAssigned(stage: string | null | undefined): boolean {
  return (
    stage === "to_store" ||
    stage === "at_store" ||
    stage === "to_customer" ||
    stage === "delivered"
  );
}

/** What the store reads about the courier of a delivery order, or null. */
export function storeCourierLine(
  stage: string | null | undefined,
  courierName?: string | null,
): string | null {
  switch (stage) {
    case "waiting":
      return "Nenhum motoboy aceitou ainda.";
    case "searching":
      return "Procurando motoboy…";
    case "to_store":
      return `${courierDisplayName(courierName)} a caminho da loja`;
    case "at_store":
      return `${courierDisplayName(courierName)} chegou`;
    case "to_customer":
      return "Saiu para entrega";
    default:
      return null;
  }
}

/** What the customer reads about the courier while the order is ready, or null. */
export function customerCourierLine(
  stage: string | null | undefined,
): string | null {
  switch (stage) {
    case "searching":
      return "Procurando um motoboy perto da loja";
    case "to_store":
      return "Um motoboy aceitou e está indo até a loja";
    case "at_store":
      return "O motoboy chegou na loja";
    default:
      return null;
  }
}

/** Asked before a customer cancels an order, from the orders list or the tracking screen. */
export const CANCEL_ORDER_CONFIRMATION = {
  title: "Cancelar pedido?",
  message: "Dá para cancelar enquanto a loja ainda não começou a preparar.",
  confirmText: "Cancelar pedido",
  cancelText: "Manter pedido",
  destructive: true,
} as const;

export function trackingFreshnessLabel(freshness: string) {
  switch (freshness) {
    case "fresh":
      return "Posição atualizada recentemente";
    case "stale":
      return "Última posição há algum tempo";
    default:
      return "Ainda sem posição recente";
  }
}
