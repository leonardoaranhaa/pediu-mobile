import { describe, expect, it } from "vitest";

import {
  answeredOfferOutcome,
  boundedDispatchOfferTtl,
  OFFER_TAKEN_MESSAGE,
  dispatchOfferExpiresAt,
  dispatchReofferKey,
  offerStillBlocksCourier,
} from "../server/domain/dispatch";

describe("dispatch reoffer policy", () => {
  it("bounds a courier offer TTL to one minute through two hours", () => {
    expect(boundedDispatchOfferTtl(10_000)).toBe(60_000);
    expect(boundedDispatchOfferTtl(15 * 60_000)).toBe(15 * 60_000);
    expect(boundedDispatchOfferTtl(3 * 60 * 60_000)).toBe(120 * 60_000);
    expect(boundedDispatchOfferTtl(Number.NaN)).toBe(10 * 60_000);
  });

  it("calculates expiration from the supplied clock", () => {
    const now = new Date("2026-10-01T12:00:00.000Z");
    expect(dispatchOfferExpiresAt(now, 2 * 60_000).toISOString()).toBe(
      "2026-10-01T12:02:00.000Z",
    );
  });

  it("keeps reoffer retries on one deterministic key per order and courier", () => {
    expect(dispatchReofferKey(42, 77)).toBe("dispatch-reoffer-42-77");
    expect(dispatchReofferKey(42, 77)).toBe(dispatchReofferKey(42, 77));
    expect(dispatchReofferKey(42, 78)).not.toBe(dispatchReofferKey(42, 77));
  });

  it("lets an expired offer be sent again and keeps a live one blocked", () => {
    const now = new Date("2026-10-01T12:00:00.000Z");
    expect(offerStillBlocksCourier("accepted", now, now)).toBe(true);
    expect(
      offerStillBlocksCourier("pending", new Date("2026-10-01T12:01:00.000Z"), now),
    ).toBe(true);
    expect(
      offerStillBlocksCourier("pending", new Date("2026-10-01T11:59:00.000Z"), now),
    ).toBe(false);
    expect(offerStillBlocksCourier("expired", now, now)).toBe(false);
    expect(offerStillBlocksCourier("rejected", now, now)).toBe(false);
    expect(offerStillBlocksCourier("cancelled", now, now)).toBe(false);
  });
});

describe("answering an offer that is no longer pending", () => {
  it("repeats only the courier's own answer", () => {
    expect(answeredOfferOutcome({ status: "accepted", accept: true, hasOwnAssignment: true })).toEqual({ replay: true });
    expect(answeredOfferOutcome({ status: "rejected", accept: false, hasOwnAssignment: false })).toEqual({ replay: true });
  });

  it("refuses accepting a ride another courier already took", () => {
    // Found by the usage simulation: the loser used to get OK and an empty ride tab.
    expect(answeredOfferOutcome({ status: "cancelled", accept: true, hasOwnAssignment: false })).toEqual({
      refusal: OFFER_TAKEN_MESSAGE,
    });
  });

  it("refuses the other stale answers with a clear reason", () => {
    expect(answeredOfferOutcome({ status: "expired", accept: true, hasOwnAssignment: false })).toEqual({ refusal: "Esta oferta expirou" });
    expect(answeredOfferOutcome({ status: "rejected", accept: true, hasOwnAssignment: false })).toEqual({ refusal: "Você recusou esta corrida." });
    expect(answeredOfferOutcome({ status: "accepted", accept: false, hasOwnAssignment: true })).toEqual({ refusal: "Você já aceitou esta corrida." });
    expect(answeredOfferOutcome({ status: "accepted", accept: true, hasOwnAssignment: false })).toEqual({
      refusal: "Esta corrida não está mais disponível.",
    });
  });
});
