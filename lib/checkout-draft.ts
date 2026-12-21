/**
 * The choices made on the checkout screen (payment, tip, coupon...), saved on
 * the device so leaving the screen or reloading the page does not undo them
 * (QA R2-19, R2-34). Only for the same store and for a day; cleared when the
 * order is placed.
 */
export type CheckoutPaymentMethod = "pix" | "cash" | "card_credit" | "card_debit" | "fiado";

export type CheckoutDraft = {
  storeId: number;
  paymentMethod: CheckoutPaymentMethod;
  tipAmount: number;
  couponCode: string;
  fulfillment: "standard" | "flash";
  fulfillmentMode: "delivery" | "pickup";
  changeFor: string;
  /**
   * The key sent with "Confirmar pedido". Kept with the choices so leaving the
   * screen or reloading after a lost answer sends the same key, and the
   * server answers with the order it already created (QA R3-47).
   */
  idempotencyKey?: string;
  savedAt: number;
};

export const CHECKOUT_DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const checkoutDraftKey = (userId: number) => `pediu:checkout:user:${userId}:v1`;

const PAYMENT_METHODS: readonly CheckoutPaymentMethod[] = ["pix", "cash", "card_credit", "card_debit", "fiado"];

/** The saved draft for this store, or null when there is none, it is old or it is broken. */
export function parseCheckoutDraft(
  raw: string | null | undefined,
  storeId: number | undefined,
  now = Date.now(),
): CheckoutDraft | null {
  if (!raw || !storeId) return null;
  let value: Partial<CheckoutDraft>;
  try {
    value = JSON.parse(raw) as Partial<CheckoutDraft>;
  } catch {
    return null;
  }
  if (!value || typeof value !== "object" || value.storeId !== storeId) return null;
  if (typeof value.savedAt !== "number" || now - value.savedAt > CHECKOUT_DRAFT_MAX_AGE_MS)
    return null;
  const tip = Number(value.tipAmount);
  return {
    storeId,
    paymentMethod: PAYMENT_METHODS.includes(value.paymentMethod as CheckoutPaymentMethod)
      ? (value.paymentMethod as CheckoutPaymentMethod)
      : "pix",
    tipAmount: Number.isFinite(tip) && tip >= 0 && tip <= 500 ? tip : 0,
    couponCode:
      typeof value.couponCode === "string" ? value.couponCode.trim().toUpperCase().slice(0, 40) : "",
    fulfillment: value.fulfillment === "flash" ? "flash" : "standard",
    fulfillmentMode: value.fulfillmentMode === "pickup" ? "pickup" : "delivery",
    changeFor: typeof value.changeFor === "string" ? value.changeFor.slice(0, 12) : "",
    idempotencyKey:
      typeof value.idempotencyKey === "string" &&
      value.idempotencyKey.trim().length >= 8 &&
      value.idempotencyKey.length <= 160
        ? value.idempotencyKey.trim()
        : undefined,
    savedAt: value.savedAt,
  };
}
