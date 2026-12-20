/**
 * Rules the team follows when it reviews a store or a courier. Shared by the
 * admin screens and the server, so both say the same thing.
 */

/** A refusal or suspension must say why: the store owner or courier reads it. */
export const REVIEW_REASON_MIN = 5;
export const REVIEW_REASON_MAX = 255;

export const REVIEW_REASON_REQUIRED =
  "Escreva o motivo (pelo menos 5 letras). A pessoa vai ler esse texto no app.";

export function reviewReasonError(reason: string | null | undefined): string | null {
  const text = (reason ?? "").trim();
  if (text.length < REVIEW_REASON_MIN) return REVIEW_REASON_REQUIRED;
  if (text.length > REVIEW_REASON_MAX) return `Use no máximo ${REVIEW_REASON_MAX} caracteres.`;
  return null;
}

export type CourierDocuments = {
  vehicleType?: "bike" | "moto" | "car";
  documentNumber?: string | null;
  documentPhoto?: string | null;
  vehiclePhoto?: string | null;
  selfiePhoto?: string | null;
  vehicleDocumentPhoto?: string | null;
  cpf?: string | null;
};

/** What the courier still has to send before the team can check it. */
export function courierDocumentGaps(profile: CourierDocuments): string[] {
  const motorized = profile.vehicleType !== undefined && profile.vehicleType !== "bike";
  return [
    !profile.cpf?.trim() && "CPF e dados novos da CNH",
    !profile.documentNumber?.trim() && "número da CNH",
    !profile.documentPhoto && "foto da CNH",
    motorized && !profile.vehicleDocumentPhoto && "documento do veículo",
    !profile.vehiclePhoto && "foto do veículo",
    !profile.selfiePhoto && "selfie",
  ].filter((item): item is string => Boolean(item));
}

export const CREDIT_PRICE_ERROR =
  "Preço do crédito: use um valor maior que zero, como 0,50 ou 1,50.";
export const DAILY_CAP_ERROR = "Limite diário: use um número inteiro de 1 a 500.";

/** "0,5", "1,50", "R$ 1.5" become "0.50"/"1.50"/"1.50". Null when it is not a positive price. */
export function parseCreditPrice(value: string | number): string | null {
  const text = String(value).trim().replace(/^R\$\s*/i, "");
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(text)) return null;
  const amount = Number(text.replace(",", "."));
  return amount > 0 ? amount.toFixed(2) : null;
}

/** Whole number of ads per store per day, 1 to 500. Null otherwise. */
export function parseDailyCap(value: string | number): number | null {
  const text = String(value).trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const cap = Number(text);
  return cap >= 1 && cap <= 500 ? cap : null;
}

export const COURIER_DOCUMENTS_MISSING =
  "Este entregador ainda não enviou todos os documentos. Use Pedir correção para pedir o envio.";
export const COURIER_CHECKLIST_MISSING =
  "Marque todos os itens da conferência antes de aprovar.";
