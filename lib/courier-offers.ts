/**
 * The courier's offer list over time: which offer comes first, when an offer
 * can no longer be accepted, and the short undo window of "Recusar".
 *
 * Pure functions over plain timestamps (ms) so the timing is testable; the
 * screen ticks `now` once a second and feeds every poll of the offers query in.
 */

/** How long an offer that ended stays on screen saying why. */
export const OFFER_END_NOTICE_MS = 4_000;
/** How long "Recusar" waits before the refusal goes out, so a slip can be undone. */
export const DECLINE_UNDO_MS = 5_000;
// An offer that leaves the list this close to its deadline is treated as expired.
const EXPIRY_GRACE_MS = 2_000;

export type OfferLike = { id: number; expiresAt: Date | string };

export type OfferEndReason = "expired" | "gone";

export type TrackedOffer<T extends OfferLike> = {
  offer: T;
  /** The offer can no longer be accepted; the card says why for a moment. */
  ended?: { reason: OfferEndReason; at: number; message?: string };
  /** "Recusar" was tapped: the refusal goes out at this moment unless undone. */
  declineAt?: number;
  /** The refusal went out; the card stays hidden until the server drops the offer. */
  declined?: boolean;
};

/** Milliseconds until the offer expires; an unreadable deadline never expires here. */
export function offerMsLeft(offer: OfferLike, now: number): number {
  const end = new Date(offer.expiresAt).getTime();
  return Number.isFinite(end) ? end - now : Number.POSITIVE_INFINITY;
}

/** The offer that expires first comes first; ties keep the order they arrived in. */
export function sortOffersBySoonest<T extends OfferLike>(offers: readonly T[]): T[] {
  return offers
    .map((offer, index) => ({ offer, index, left: offerMsLeft(offer, 0) }))
    .sort((a, b) => (a.left === b.left ? a.index - b.index : a.left < b.left ? -1 : 1))
    .map((entry) => entry.offer);
}

function sortTracked<T extends OfferLike>(tracks: TrackedOffer<T>[]): TrackedOffer<T>[] {
  const order = sortOffersBySoonest(tracks.map((track) => track.offer));
  return order.map((offer) => tracks.find((track) => track.offer === offer)!);
}

function end<T extends OfferLike>(
  track: TrackedOffer<T>,
  reason: OfferEndReason,
  now: number,
  message?: string,
): TrackedOffer<T> {
  return { ...track, declineAt: undefined, ended: { reason, at: now, message } };
}

/**
 * Merges a poll of the offers query (`incoming`, undefined while it has not
 * answered) into what the screen tracks. Offers that reach their deadline or
 * leave the list are kept, ended, so the card can say why before it goes.
 */
export function trackOffers<T extends OfferLike>(
  previous: readonly TrackedOffer<T>[],
  incoming: readonly T[] | undefined,
  now: number,
): TrackedOffer<T>[] {
  const before = new Map(previous.map((track) => [track.offer.id, track]));
  const list = incoming ?? previous.map((track) => track.offer);
  const seen = new Set<number>();
  const next: TrackedOffer<T>[] = [];
  for (const offer of list) {
    if (seen.has(offer.id)) continue;
    seen.add(offer.id);
    let track: TrackedOffer<T> = { ...before.get(offer.id), offer };
    if (!track.ended && !track.declined && offerMsLeft(offer, now) <= 0) {
      track = end(track, "expired", now);
    }
    next.push(track);
  }
  for (const track of previous) {
    if (seen.has(track.offer.id) || track.declined) continue;
    if (track.ended) {
      if (now - track.ended.at < OFFER_END_NOTICE_MS) next.push(track);
      continue;
    }
    // Gone from the list before its deadline: another courier took it or the order changed.
    next.push(
      end(track, offerMsLeft(track.offer, now) <= EXPIRY_GRACE_MS ? "expired" : "gone", now),
    );
  }
  return sortTracked(next);
}

/** The cards on screen: refused ones and ended ones whose notice is over are hidden. */
export function visibleOffers<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  now: number,
): TrackedOffer<T>[] {
  return tracks.filter(
    (track) => !track.declined && !(track.ended && now - track.ended.at >= OFFER_END_NOTICE_MS),
  );
}

function update<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  offerId: number,
  change: (track: TrackedOffer<T>) => TrackedOffer<T>,
): TrackedOffer<T>[] {
  return tracks.map((track) => (track.offer.id === offerId ? change(track) : track));
}

/** "Recusar": starts the undo window; nothing is sent yet. */
export function declineOffer<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  offerId: number,
  now: number,
): TrackedOffer<T>[] {
  return update(tracks, offerId, (track) =>
    track.ended || track.declined ? track : { ...track, declineAt: now + DECLINE_UNDO_MS },
  );
}

/** "Desfazer": the offer is back as it was. */
export function undoDecline<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  offerId: number,
): TrackedOffer<T>[] {
  return update(tracks, offerId, (track) => ({ ...track, declineAt: undefined }));
}

/** Refusals whose undo window is over (all of them when `now` is Infinity). */
export function dueDeclines<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  now: number,
): number[] {
  return tracks
    .filter(
      (track) => track.declineAt != null && track.declineAt <= now && !track.ended && !track.declined,
    )
    .map((track) => track.offer.id);
}

/** The refusal went out: hide the card until the server drops the offer. */
export function markDeclined<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  offerIds: readonly number[],
): TrackedOffer<T>[] {
  const ids = new Set(offerIds);
  return tracks.map((track) =>
    ids.has(track.offer.id) ? { ...track, declineAt: undefined, declined: true } : track,
  );
}

/** The refusal did not go through: show the offer again. */
export function restoreOffer<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  offerId: number,
): TrackedOffer<T>[] {
  return update(tracks, offerId, (track) => ({ ...track, declined: false }));
}

/** The server refused "Aceitar" (expired, taken): the card says so, then goes. */
export function endOffer<T extends OfferLike>(
  tracks: readonly TrackedOffer<T>[],
  offerId: number,
  now: number,
  message?: string,
): TrackedOffer<T>[] {
  const reason: OfferEndReason = message && /expir/i.test(message) ? "expired" : "gone";
  return update(tracks, offerId, (track) =>
    track.ended ? track : end(track, reason, now, reason === "gone" ? message : undefined),
  );
}

/** What the card shows and allows right now. */
export function offerCardState<T extends OfferLike>(
  track: TrackedOffer<T>,
  now: number,
):
  | { kind: "live"; canAccept: boolean }
  | { kind: "declining"; secondsToUndo: number }
  | { kind: "ended"; text: string } {
  if (track.ended) {
    return {
      kind: "ended",
      text:
        track.ended.reason === "expired"
          ? "Oferta expirada"
          : (track.ended.message ?? "Esta corrida não está mais disponível"),
    };
  }
  if (track.declineAt != null) {
    return { kind: "declining", secondsToUndo: Math.max(0, Math.ceil((track.declineAt - now) / 1000)) };
  }
  return { kind: "live", canAccept: offerMsLeft(track.offer, now) > 0 };
}

/**
 * True when the server refused "Aceitar" because the offer itself is over
 * (expired, taken, already refused, gone): the card shows it instead of a
 * notice at the top. Other failures (no internet) leave the offer as it was.
 */
export function acceptRefusalEndsOffer(message: string | undefined): boolean {
  return Boolean(
    message && /expir|não está mais disponível|já aceitou|por outro entregador|recusou|não encontrada/i.test(message),
  );
}
