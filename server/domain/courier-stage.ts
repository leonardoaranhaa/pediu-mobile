import { offerStillBlocksCourier } from "./dispatch";

/**
 * Where the courier side of a delivery order stands, as the store and the
 * customer see it:
 * - "none": nothing to say (pickup order, not ready yet, or cancelled);
 * - "waiting": ready, but no courier call is live (none made, or all lapsed);
 * - "searching": an offer is out and nobody took it yet;
 * - "to_store": a courier accepted and is on the way to the store;
 * - "at_store": the courier tapped "Cheguei na loja";
 * - "to_customer": the courier picked the order up;
 * - "delivered": the order reached the customer.
 */
export type CourierStage =
  | "none"
  | "waiting"
  | "searching"
  | "to_store"
  | "at_store"
  | "to_customer"
  | "delivered";

export function deriveCourierStage(input: {
  orderStatus: string;
  fulfillmentMode?: string | null;
  assignmentStatus?: string | null;
  hasPendingOffer?: boolean;
}): CourierStage {
  if (input.fulfillmentMode === "pickup") return "none";
  if (input.orderStatus === "Entregue") return "delivered";
  // The order status wins once the food left: a store operator may deliver
  // without a courier assignment of its own.
  if (input.orderStatus === "A caminho") return "to_customer";
  if (input.orderStatus !== "Pronto") return "none";
  switch (input.assignmentStatus) {
    case "assigned":
      return "to_store";
    case "arrived":
      return "at_store";
    case "in_transit":
      return "to_customer";
    case "delivered":
      return "delivered";
    default:
      // No assignment, or a cancelled one: the order is up for grabs again.
      return input.hasPendingOffer ? "searching" : "waiting";
  }
}

/** True when at least one offer for the order can still be accepted. */
export function hasLiveOffer(
  offers: { status: string; expiresAt: Date | string | null }[],
  now: Date,
): boolean {
  return offers.some(
    (offer) =>
      offer.status === "pending" &&
      offerStillBlocksCourier(offer.status, offer.expiresAt, now),
  );
}

/** What a courier step does with the assignment as it is now. */
export type CourierStepOutcome =
  | { action: "mark" }
  | { action: "keep" }
  | { refusal: string };

export const RIDE_NOT_YOURS_MESSAGE = "Esta corrida não está mais com você.";
export const RIDE_FINISHED_MESSAGE = "Esta entrega já foi concluída.";
export const PICKUP_BEFORE_ACCEPT_MESSAGE =
  "Retire o pedido só depois de aceitar a corrida.";

/**
 * "Cheguei na loja". The first tap marks the arrival; a repeat (double tap, or
 * a retry after the answer got lost on a bad connection) keeps what is stored
 * instead of failing, and so does a tap after the pickup.
 */
export function courierArrivalOutcome(
  assignmentStatus: string | null | undefined,
): CourierStepOutcome {
  switch (assignmentStatus) {
    case "assigned":
      return { action: "mark" };
    case "arrived":
    case "in_transit":
      return { action: "keep" };
    case "delivered":
      return { refusal: RIDE_FINISHED_MESSAGE };
    default:
      return { refusal: RIDE_NOT_YOURS_MESSAGE };
  }
}

/**
 * "Pedido retirado". Allowed once the ride is accepted, with or without the
 * arrival tap; a repeat after the pickup went through is not an error.
 */
export function courierPickupOutcome(
  assignmentStatus: string | null | undefined,
): CourierStepOutcome {
  switch (assignmentStatus) {
    case "assigned":
    case "arrived":
      return { action: "mark" };
    case "in_transit":
      return { action: "keep" };
    case "delivered":
      return { refusal: RIDE_FINISHED_MESSAGE };
    default:
      return { refusal: PICKUP_BEFORE_ACCEPT_MESSAGE };
  }
}
