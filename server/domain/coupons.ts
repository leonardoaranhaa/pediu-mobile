import { randomBytes } from "node:crypto";

/**
 * The form a coupon code is compared in. Lookups and redemptions compare it
 * with upper(code), so a code works however the customer types it, including
 * older Club codes that were stored with lowercase letters.
 */
export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}

export const CLUB_COUPON_PREFIX = "CLUBE-";
// 32 symbols without 0/O and 1/I, so a code copied by hand is not misread.
const CLUB_COUPON_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CLUB_COUPON_LENGTH = 8;

/**
 * A short code for a Club reward, such as CLUBE-7KQ2M9XP: uppercase, so it
 * reads the same as the checkout field, with 40 random bits.
 */
export function generateClubCouponCode(
  random: (size: number) => Uint8Array = randomBytes,
): string {
  const bytes = random(CLUB_COUPON_LENGTH);
  let suffix = "";
  for (let index = 0; index < CLUB_COUPON_LENGTH; index += 1) {
    // 256 is a multiple of 32, so every symbol is equally likely.
    suffix += CLUB_COUPON_ALPHABET[bytes[index] % CLUB_COUPON_ALPHABET.length];
  }
  return `${CLUB_COUPON_PREFIX}${suffix}`;
}

export type CouponForCalculation = {
  code: string;
  type: string;
  value: string | number;
  minSubtotal: string | number;
  maxDiscount: string | number | null;
  active: number;
  expiresAt: Date | null;
};

export type CouponCalculation = {
  valid: boolean;
  code?: string;
  discount: string;
  reason?: string;
  /** Why it was refused: the code itself, or a bag below the coupon's minimum. */
  refusal?: "code" | "minimum";
};

function brl(cents: number) {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export function calculateCouponDiscount(coupon: CouponForCalculation | undefined, subtotal: number, now = Date.now()): CouponCalculation {
  if (!coupon || coupon.active !== 1 || (coupon.expiresAt && coupon.expiresAt.getTime() <= now)) {
    return { valid: false, discount: "0.00", reason: "Cupom inválido, inativo ou expirado", refusal: "code" };
  }

  const subtotalCents = Math.round(subtotal * 100);
  const minimumCents = Math.round(Number(coupon.minSubtotal) * 100);
  if (subtotalCents < minimumCents) {
    // The minimum and what is missing, not only "mínimo não atingido" (QA R3-39).
    return {
      valid: false,
      discount: "0.00",
      reason: `Este cupom vale a partir de ${brl(minimumCents)} em produtos. Faltam ${brl(minimumCents - subtotalCents)}`,
      refusal: "minimum",
    };
  }

  const rawCents = coupon.type === "percentage"
    ? Math.round(subtotalCents * Number(coupon.value) / 100)
    : Math.round(Number(coupon.value) * 100);
  const capCents = coupon.maxDiscount == null ? rawCents : Math.round(Number(coupon.maxDiscount) * 100);
  const discountCents = Math.min(rawCents, subtotalCents, capCents);

  return { valid: true, code: coupon.code, discount: (discountCents / 100).toFixed(2) };
}

export type CouponUsage = {
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  ownerUserId: number | null;
};

export const COUPON_EXHAUSTED_REASON = "Este cupom já atingiu o limite de usos";
export const COUPON_ALREADY_USED_REASON = "Você já usou este cupom";
export const COUPON_NOT_YOURS_REASON = "Este cupom é pessoal e pertence a outra conta";

/**
 * Checks the limits a coupon carries for one customer. `userUses` counts the
 * customer's orders that still hold this coupon (cancelled orders give it back).
 */
export function couponUsageRejection(
  coupon: CouponUsage,
  userId: number,
  userUses: number,
): string | null {
  if (coupon.ownerUserId != null && coupon.ownerUserId !== userId) return COUPON_NOT_YOURS_REASON;
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) return COUPON_EXHAUSTED_REASON;
  if (coupon.perUserLimit != null && userUses >= coupon.perUserLimit) return COUPON_ALREADY_USED_REASON;
  return null;
}

export const COUPON_INVALID_REASON = "Cupom inválido, inativo ou expirado";

/**
 * Why a coupon could not be taken for an order after it passed the quote
 * (it changed in between): gone or switched off, someone else's, or used up.
 */
export function couponRedemptionRefusal(
  coupon: { ownerUserId: number | null; active: number; expiresAt: Date | null } | undefined,
  userId: number,
  now = Date.now(),
): string {
  if (!coupon || coupon.active !== 1 || (coupon.expiresAt && coupon.expiresAt.getTime() <= now)) {
    return COUPON_INVALID_REASON;
  }
  if (coupon.ownerUserId != null && coupon.ownerUserId !== userId) return COUPON_NOT_YOURS_REASON;
  return COUPON_EXHAUSTED_REASON;
}
