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

/** The payment method by name: card on delivery is not cash (QA R3-60). */
export function paymentMethodName(method: string | null | undefined): string {
  switch (method) {
    case "pix":
      return "PIX";
    case "cash":
      return "Dinheiro";
    case "card_credit":
      return "Cartão de crédito na entrega";
    case "card_debit":
      return "Cartão de débito na entrega";
    case "card":
      return "Cartão";
    case "fiado":
      return "Fiado";
    default:
      return "A confirmar";
  }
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

/**
 * Said under "Procurando motoboy…" while an offer is out: the call already went
 * by itself, so the store has nothing to tap (QA R4-03).
 */
export const STORE_SEARCHING_HINT =
  "Os motoboys por perto já receberam a oferta. Não precisa tocar em nada.";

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

/**
 * The same question naming the order: "Cancelar o pedido #8 da Loja X?", so
 * nobody cancels one order thinking it is another (QA R2-35).
 */
export function cancelOrderConfirmation(order: {
  id: number;
  storeName?: string | null;
}) {
  const store = order.storeName?.trim();
  return {
    ...CANCEL_ORDER_CONFIRMATION,
    title: store
      ? `Cancelar o pedido #${order.id} da ${store}?`
      : `Cancelar o pedido #${order.id}?`,
  };
}

/** Shown instead of cancelling while there is no internet (nothing is queued). */
export const CANCEL_ORDER_OFFLINE =
  "Sem conexão com a internet. O pedido não foi cancelado. Confira sua rede e tente de novo.";

/** Shown instead of a store order action while there is no internet (nothing is queued). */
export const STORE_ORDER_OFFLINE =
  "Sem conexão com a internet. O pedido não mudou. Confira sua rede e toque de novo.";

/**
 * The status a customer reads. A PIX order waits for the payment before the
 * store sees it, so "Pedido recebido" would be wrong (QA R2-56).
 */
export function customerOrderStatusLabel(
  status: string,
  pixPending?: boolean | null,
): string {
  if (status === "Pendente" && pixPending) return "Aguardando PIX";
  return orderStatusCopy(status).label;
}

/** "R$ 5,00" with a non-breaking space, so large text never splits it in two lines. */
export function brl(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  return `R$ ${(Number.isFinite(amount) ? amount : 0).toFixed(2).replace(".", ",")}`;
}

/** "Cupom CLUBE-AB12: − R$ 5,00" for an order placed with a coupon, or null. */
export function orderDiscountLine(order: {
  couponCode?: string | null;
  discount?: string | number | null;
}): string | null {
  const discount = Number(order.discount ?? 0);
  if (!(discount > 0)) return null;
  const code = order.couponCode?.trim();
  return `${code ? `Cupom ${code}` : "Desconto"}: − ${brl(discount)}`;
}

/**
 * Price of an order line on the store's card: the line total, plus the unit price
 * when there is more than one, so "2× Batata frita" never leaves "each or total?"
 * open (QA R4-16).
 */
export function orderLinePrice(quantity: number | string | null | undefined, unitPrice: string | number | null | undefined): string {
  const qty = Math.max(1, Math.round(Number(quantity ?? 1)) || 1);
  const unit = Number(unitPrice ?? 0);
  if (qty === 1) return brl(unit);
  return `${brl(Math.round(unit * qty * 100) / 100)} (${brl(unit)} cada)`;
}

/**
 * The lines between the items and the total of an order card: delivery fee,
 * tip and coupon, so the store sees how the total adds up (QA R3-59, R2-65).
 */
export function orderMoneyLines(order: {
  fulfillmentMode?: string | null;
  deliveryFeeSnapshot?: string | number | null;
  tipAmount?: string | number | null;
  couponCode?: string | null;
  discount?: string | number | null;
}): string[] {
  const lines: string[] = [];
  const fee = Number(order.deliveryFeeSnapshot ?? 0);
  if (order.fulfillmentMode !== "pickup" && fee > 0) lines.push(`Entrega: ${brl(fee)}`);
  const tip = Number(order.tipAmount ?? 0);
  if (tip > 0) lines.push(`Gorjeta: ${brl(tip)}`);
  const discount = orderDiscountLine(order);
  if (discount) lines.push(discount);
  return lines;
}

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
