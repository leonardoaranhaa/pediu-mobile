import { STORE_NEVER_ACCEPTED_REASON } from "./pilot-ops";

/**
 * Why an order was cancelled. `orders.cancelReason` keeps the sentence the
 * customer reads; the store reads its own version of it (storeCancelLine).
 */

/** Saved when the customer cancels the order themselves. */
export const CUSTOMER_CANCELLED_REASON = "Você cancelou este pedido.";

/** Saved when a PIX order expires before it is paid (the store never saw it). */
export const PIX_NOT_PAID_REASON =
  "O PIX não foi pago a tempo. Por isso o pedido foi cancelado.";

const STORE_REFUSED = "A loja recusou o pedido.";
const STORE_REFUSED_WITH_REASON = "A loja recusou o pedido. Motivo: ";

/** The reasons offered to the store when it refuses an order. */
export const STORE_REFUSAL_REASONS = [
  "Acabou um item do pedido",
  "Cozinha cheia agora",
  "Endereço fora da área de entrega",
  "A loja vai fechar agora",
] as const;

/** Longest reason the store may type (fits orders.cancelReason with the prefix). */
export const STORE_REFUSAL_REASON_MAX = 120;

/** The sentence the customer reads when the store refuses the order. */
export function storeRefusalReason(reason?: string | null): string {
  const clean = (reason ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!]+$/, "")
    .slice(0, STORE_REFUSAL_REASON_MAX);
  return clean ? `${STORE_REFUSED_WITH_REASON}${clean}.` : STORE_REFUSED;
}

/** What the store reads on a cancelled order, from the saved reason. */
export function storeCancelLine(cancelReason?: string | null): string {
  const reason = cancelReason?.trim() ?? "";
  if (reason === STORE_NEVER_ACCEPTED_REASON)
    return "Cancelado automaticamente: o prazo para aceitar acabou.";
  if (reason === CUSTOMER_CANCELLED_REASON) return "O cliente cancelou o pedido.";
  if (reason === PIX_NOT_PAID_REASON) return "Cancelado: o cliente não pagou o PIX.";
  if (reason.startsWith(STORE_REFUSED_WITH_REASON))
    return `Você recusou este pedido. Motivo: ${reason.slice(STORE_REFUSED_WITH_REASON.length)}`;
  if (reason === STORE_REFUSED) return "Você recusou este pedido.";
  return reason || "Pedido cancelado.";
}
