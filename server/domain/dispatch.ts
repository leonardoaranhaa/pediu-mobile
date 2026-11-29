export const DEFAULT_DISPATCH_OFFER_TTL_MS = 10 * 60_000;
export const MIN_DISPATCH_OFFER_TTL_MS = 60_000;
export const MAX_DISPATCH_OFFER_TTL_MS = 120 * 60_000;

export function boundedDispatchOfferTtl(ttlMs = DEFAULT_DISPATCH_OFFER_TTL_MS) {
  if (!Number.isFinite(ttlMs)) return DEFAULT_DISPATCH_OFFER_TTL_MS;
  return Math.min(
    Math.max(Math.trunc(ttlMs), MIN_DISPATCH_OFFER_TTL_MS),
    MAX_DISPATCH_OFFER_TTL_MS,
  );
}

export function dispatchOfferExpiresAt(
  now: Date,
  ttlMs = DEFAULT_DISPATCH_OFFER_TTL_MS,
) {
  return new Date(now.getTime() + boundedDispatchOfferTtl(ttlMs));
}

export function dispatchReofferKey(orderId: number, courierUserId: number) {
  return `dispatch-reoffer-${orderId}-${courierUserId}`;
}

export function offerStillBlocksCourier(
  status: string,
  expiresAt: Date | string | null | undefined,
  now: Date,
) {
  if (status === "accepted") return true;
  if (status !== "pending") return false;
  if (!expiresAt) return true;
  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  return expiry.getTime() > now.getTime();
}

export const OFFER_TAKEN_MESSAGE = "Outro entregador já aceitou esta corrida.";

/**
 * Answer to a courier who responds to an offer that is no longer pending.
 * Only a repeat of the courier's own answer succeeds (a double tap). Anything
 * else is refused, so the app never opens the ride tab for a ride that another
 * courier took, that expired, or that this courier already declined.
 */
export function answeredOfferOutcome(input: {
  status: string;
  accept: boolean;
  hasOwnAssignment: boolean;
}): { replay: true } | { refusal: string } {
  if (input.accept && input.status === "accepted" && input.hasOwnAssignment) return { replay: true };
  if (!input.accept && input.status === "rejected") return { replay: true };
  if (input.status === "expired") return { refusal: "Esta oferta expirou" };
  if (input.status === "rejected") return { refusal: "Você recusou esta corrida." };
  if (input.status === "accepted")
    return { refusal: input.accept ? "Esta corrida não está mais disponível." : "Você já aceitou esta corrida." };
  // Pending offers of the other couriers are cancelled when one of them accepts.
  return { refusal: OFFER_TAKEN_MESSAGE };
}
