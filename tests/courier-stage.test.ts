import { describe, expect, it } from "vitest";
import {
  PICKUP_BEFORE_ACCEPT_MESSAGE,
  RIDE_FINISHED_MESSAGE,
  RIDE_NOT_YOURS_MESSAGE,
  courierArrivalOutcome,
  courierPickupOutcome,
  deriveCourierStage,
  hasLiveOffer,
} from "../server/domain/courier-stage";

const now = new Date("2026-11-30T18:00:00.000Z");

describe("courier stage the store and the customer see", () => {
  it("follows the accepted ride from the store to the customer", () => {
    // Found by QA: the store list said "Chamar motoboy" with the courier on the way.
    expect(deriveCourierStage({ orderStatus: "Pronto", assignmentStatus: "assigned" })).toBe("to_store");
    expect(deriveCourierStage({ orderStatus: "Pronto", assignmentStatus: "arrived" })).toBe("at_store");
    expect(deriveCourierStage({ orderStatus: "A caminho", assignmentStatus: "in_transit" })).toBe("to_customer");
    expect(deriveCourierStage({ orderStatus: "Entregue", assignmentStatus: "delivered" })).toBe("delivered");
  });

  it("tells a live call from a ready order nobody was called for", () => {
    expect(deriveCourierStage({ orderStatus: "Pronto", hasPendingOffer: true })).toBe("searching");
    expect(deriveCourierStage({ orderStatus: "Pronto", hasPendingOffer: false })).toBe("waiting");
  });

  it("puts a ready order back up for grabs when its assignment was cancelled", () => {
    expect(
      deriveCourierStage({ orderStatus: "Pronto", assignmentStatus: "cancelled", hasPendingOffer: false }),
    ).toBe("waiting");
  });

  it("says nothing for pickup orders or orders still in the kitchen", () => {
    expect(deriveCourierStage({ orderStatus: "Pronto", fulfillmentMode: "pickup", assignmentStatus: "assigned" })).toBe("none");
    expect(deriveCourierStage({ orderStatus: "Entregue", fulfillmentMode: "pickup" })).toBe("none");
    expect(deriveCourierStage({ orderStatus: "Preparando" })).toBe("none");
    expect(deriveCourierStage({ orderStatus: "Cancelado", assignmentStatus: "assigned" })).toBe("none");
  });

  it("trusts the order status once the food left the store", () => {
    // A store operator may deliver without an assignment of its own.
    expect(deriveCourierStage({ orderStatus: "A caminho" })).toBe("to_customer");
  });

  it("counts only pending offers that did not expire as a live call", () => {
    expect(hasLiveOffer([{ status: "pending", expiresAt: new Date(now.getTime() + 30_000) }], now)).toBe(true);
    expect(hasLiveOffer([{ status: "pending", expiresAt: new Date(now.getTime() - 1_000) }], now)).toBe(false);
    expect(hasLiveOffer([{ status: "rejected", expiresAt: new Date(now.getTime() + 30_000) }], now)).toBe(false);
    expect(hasLiveOffer([], now)).toBe(false);
  });
});

describe("courier ride steps on a bad connection", () => {
  it("marks the arrival once and keeps it on a repeated tap", () => {
    expect(courierArrivalOutcome("assigned")).toEqual({ action: "mark" });
    expect(courierArrivalOutcome("arrived")).toEqual({ action: "keep" });
    expect(courierArrivalOutcome("in_transit")).toEqual({ action: "keep" });
  });

  it("refuses an arrival on a finished or foreign ride with a clear reason", () => {
    expect(courierArrivalOutcome("delivered")).toEqual({ refusal: RIDE_FINISHED_MESSAGE });
    expect(courierArrivalOutcome("cancelled")).toEqual({ refusal: RIDE_NOT_YOURS_MESSAGE });
    expect(courierArrivalOutcome(undefined)).toEqual({ refusal: RIDE_NOT_YOURS_MESSAGE });
  });

  it("lets the pickup through with or without the arrival tap and replays a repeat", () => {
    expect(courierPickupOutcome("assigned")).toEqual({ action: "mark" });
    expect(courierPickupOutcome("arrived")).toEqual({ action: "mark" });
    expect(courierPickupOutcome("in_transit")).toEqual({ action: "keep" });
    expect(courierPickupOutcome("delivered")).toEqual({ refusal: RIDE_FINISHED_MESSAGE });
    expect(courierPickupOutcome(null)).toEqual({ refusal: PICKUP_BEFORE_ACCEPT_MESSAGE });
  });
});
