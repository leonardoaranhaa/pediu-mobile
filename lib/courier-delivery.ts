// Relative on purpose: vitest resolves this file without the "@/" alias.
import { friendlyUserMessage } from "./user-message";
import { courierEarning, formatMoney } from "../shared/pilot-ops";

/** Payment the courier takes at the door (cash, or card on the courier's machine). */
export function collectsOnDelivery(method: string | null | undefined): boolean {
  return method === "cash" || method === "card_credit" || method === "card_debit";
}

/**
 * How much the courier charges at the door, the same number the customer and
 * the store see (QA R3-58). `offer` is the short line on the offer and the
 * ride card; `door` is the checklist step. Null when nothing is charged there.
 */
export function collectOnDeliveryCopy(input: {
  paymentMethod: string | null | undefined;
  total: string | number | null | undefined;
  changeFor?: string | number | null;
}): { offer: string; door: string } | null {
  if (!collectsOnDelivery(input.paymentMethod)) return null;
  const total = Number(input.total);
  if (!Number.isFinite(total) || total <= 0) return null;
  if (input.paymentMethod === "cash") {
    const paid = Number(input.changeFor);
    const change = Number.isFinite(paid) ? Math.round((paid - total) * 100) / 100 : 0;
    if (change > 0) {
      return {
        offer: `Dinheiro · cobrar ${formatMoney(total)} · troco de ${formatMoney(change)}`,
        door: `2. Cobre ${formatMoney(total)}. O cliente paga com ${formatMoney(paid)}: devolva ${formatMoney(change)} de troco e marque abaixo`,
      };
    }
    return {
      offer: `Dinheiro · cobrar ${formatMoney(total)} · sem troco`,
      door: `2. Cobre ${formatMoney(total)} em dinheiro (sem troco) e marque abaixo`,
    };
  }
  const kind = input.paymentMethod === "card_credit" ? "crédito" : "débito";
  return {
    offer: `${kind === "crédito" ? "Crédito" : "Débito"} na entrega · passe ${formatMoney(total)} na maquininha`,
    door: `2. Passe ${formatMoney(total)} no ${kind} na maquininha e marque abaixo`,
  };
}

/**
 * An order bought on the store's credit: the customer pays nothing at the
 * door, and the store pays the courier's delivery fee and tip at pickup.
 */
export function fiadoCourierLine(input: {
  deliveryFee: string | number | null | undefined;
  tipAmount: string | number | null | undefined;
}) {
  const due = courierEarning(input.deliveryFee ?? 0, input.tipAmount ?? 0);
  return `Fiado da loja · nada a cobrar do cliente · a loja te paga ${formatMoney(due)} na retirada`;
}

export type DeliveryConfirmationGap = {
  /** Which step of the checklist is still open. */
  step: "code" | "payment";
  message: string;
};

/**
 * What still keeps "Confirmar entrega" from going through, in the order the
 * courier does it at the door: first the code the customer shows, then the
 * payment taken on delivery. Null when the delivery can be confirmed.
 */
export function deliveryConfirmationGap(input: {
  code: string;
  paymentMethod: string | null | undefined;
  paymentReceived: boolean;
}): DeliveryConfirmationGap | null {
  const code = input.code.trim();
  if (!/^\d{4}$/.test(code)) {
    return {
      step: "code",
      message: code
        ? `O código tem 4 números e você digitou ${code.length}. Confira com o cliente.`
        : "Falta o código: peça ao cliente os 4 números que aparecem no app dele.",
    };
  }
  if (collectsOnDelivery(input.paymentMethod) && !input.paymentReceived) {
    return {
      step: "payment",
      message:
        input.paymentMethod === "cash"
          ? "Falta o pagamento: receba o dinheiro e toque em \"Recebi o dinheiro\"."
          : "Falta o pagamento: passe o cartão na maquininha e toque em \"Recebi no cartão\".",
    };
  }
  return null;
}

/** True when the request never reached the server (no signal, airplane mode, server down). */
export function isNetworkFailure(message: string | null | undefined): boolean {
  return /network request failed|failed to fetch|networkerror|network error|load failed|internet connection|timed? ?out|aborted/i.test(
    message ?? "",
  );
}

export type CourierRequestNotice = {
  tone: "progress" | "offline" | "error";
  text: string;
};

/**
 * Feedback for a courier step (arrival, pickup, delivery) while it is sent,
 * when the phone is offline and when the server refuses it. Null when there
 * is nothing to say.
 */
export function courierRequestNotice(input: {
  pending: boolean;
  /** The request waits for the connection to come back (React Query paused it). */
  paused: boolean;
  /** Still pending after a long wait. */
  slow: boolean;
  errorMessage?: string | null;
  progressText: string;
  /** What to say when the request failed for lack of connection. */
  offlineText?: string;
}): CourierRequestNotice | null {
  if (input.pending && input.paused)
    return {
      tone: "offline",
      text: "Sem internet. O app envia sozinho quando a conexão voltar.",
    };
  if (input.pending)
    return {
      tone: "progress",
      text: input.slow
        ? "A conexão está lenta. Continue nesta tela, ainda estamos enviando."
        : input.progressText,
    };
  if (input.errorMessage == null) return null;
  if (isNetworkFailure(input.errorMessage))
    return {
      tone: "offline",
      text: input.offlineText ?? "Sem internet. Confira a conexão e toque de novo.",
    };
  return { tone: "error", text: friendlyUserMessage(input.errorMessage) };
}
