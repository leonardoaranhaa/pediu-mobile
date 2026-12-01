// Relative on purpose: vitest resolves this file without the "@/" alias.
import { friendlyUserMessage } from "./user-message";

/** Payment the courier takes at the door (cash, or card on the courier's machine). */
export function collectsOnDelivery(method: string | null | undefined): boolean {
  return method === "cash" || method === "card_credit" || method === "card_debit";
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
