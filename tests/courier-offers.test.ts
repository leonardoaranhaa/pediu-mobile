import { describe, expect, it } from "vitest";
import {
  DECLINE_UNDO_MS,
  acceptRefusalEndsOffer,
  OFFER_END_NOTICE_MS,
  declineOffer,
  dueDeclines,
  endOffer,
  markDeclined,
  offerCardState,
  restoreOffer,
  sortOffersBySoonest,
  trackOffers,
  undoDecline,
  visibleOffers,
} from "../lib/courier-offers";

const T0 = Date.parse("2026-12-05T12:00:00Z");
const offer = (id: number, secondsLeft: number) => ({
  id,
  expiresAt: new Date(T0 + secondsLeft * 1000).toISOString(),
});
const ids = (tracks: { offer: { id: number } }[]) => tracks.map((track) => track.offer.id);

describe("courier offer order", () => {
  it("puts the offer that expires first on top", () => {
    // Found by QA: the newest offer (1:16) sat above the one ending sooner (0:54).
    expect(ids(sortOffersBySoonest([offer(2, 76), offer(1, 54)]).map((o) => ({ offer: o })))).toEqual([1, 2]);
    expect(ids(trackOffers([], [offer(2, 76), offer(1, 54), offer(3, 10)], T0))).toEqual([3, 1, 2]);
  });

  it("keeps arrival order on ties and sends unreadable deadlines last", () => {
    const odd = { id: 9, expiresAt: "not a date" };
    expect(sortOffersBySoonest([odd, offer(4, 30), offer(5, 30)]).map((o) => o.id)).toEqual([4, 5, 9]);
  });
});

describe("an offer reaching 0:00", () => {
  it("cannot be accepted at 0:00 and says it expired", () => {
    let tracks = trackOffers([], [offer(1, 1)], T0);
    expect(offerCardState(tracks[0], T0)).toEqual({ kind: "live", canAccept: true });
    tracks = trackOffers(tracks, [offer(1, 1)], T0 + 1000);
    expect(offerCardState(tracks[0], T0 + 1000)).toEqual({ kind: "ended", text: "Oferta expirada" });
  });

  it("stays on screen briefly after the server drops it, then goes for good", () => {
    let tracks = trackOffers([], [offer(1, 1)], T0);
    tracks = trackOffers(tracks, [offer(1, 1)], T0 + 1000);
    expect(visibleOffers(tracks, T0 + 1000)).toHaveLength(1);
    // Still listed by the server after the notice: hidden, and not ended again.
    tracks = trackOffers(tracks, [offer(1, 1)], T0 + 1000 + OFFER_END_NOTICE_MS);
    expect(visibleOffers(tracks, T0 + 1000 + OFFER_END_NOTICE_MS)).toHaveLength(0);
    tracks = trackOffers(tracks, [], T0 + 2000 + OFFER_END_NOTICE_MS);
    expect(tracks).toHaveLength(0);
  });

  it("tells an offer taken before its deadline apart from an expired one", () => {
    let tracks = trackOffers([], [offer(1, 60), offer(2, 1)], T0);
    tracks = trackOffers(tracks, [], T0);
    expect(tracks.map((track) => offerCardState(track, T0))).toEqual([
      { kind: "ended", text: "Oferta expirada" },
      { kind: "ended", text: "Esta corrida não está mais disponível" },
    ]);
  });

  it("shows the server's reason when Aceitar is refused", () => {
    let tracks = trackOffers([], [offer(1, 60), offer(2, 60)], T0);
    tracks = endOffer(tracks, 1, T0, "Outro entregador já aceitou esta corrida.");
    tracks = endOffer(tracks, 2, T0, "Esta oferta expirou");
    expect(tracks.map((track) => offerCardState(track, T0))).toEqual([
      { kind: "ended", text: "Outro entregador já aceitou esta corrida." },
      { kind: "ended", text: "Oferta expirada" },
    ]);
  });

  it("keeps the last offers while the query has not answered", () => {
    const tracks = trackOffers(trackOffers([], [offer(1, 60)], T0), undefined, T0 + 1000);
    expect(ids(tracks)).toEqual([1]);
  });
});

describe("Recusar with undo", () => {
  it("sends the refusal only after the undo window", () => {
    let tracks = declineOffer(trackOffers([], [offer(1, 60)], T0), 1, T0);
    expect(offerCardState(tracks[0], T0)).toEqual({ kind: "declining", secondsToUndo: 5 });
    expect(dueDeclines(tracks, T0 + DECLINE_UNDO_MS - 1)).toEqual([]);
    expect(dueDeclines(tracks, T0 + DECLINE_UNDO_MS)).toEqual([1]);
    tracks = markDeclined(tracks, [1]);
    expect(visibleOffers(tracks, T0 + DECLINE_UNDO_MS)).toHaveLength(0);
    expect(dueDeclines(tracks, Infinity)).toEqual([]);
    // The server drops it on the next poll.
    expect(trackOffers(tracks, [], T0 + 6000)).toHaveLength(0);
  });

  it("Desfazer brings the offer back and nothing is sent", () => {
    let tracks = declineOffer(trackOffers([], [offer(1, 60)], T0), 1, T0);
    tracks = undoDecline(tracks, 1);
    expect(dueDeclines(tracks, Infinity)).toEqual([]);
    expect(offerCardState(tracks[0], T0 + 1000)).toEqual({ kind: "live", canAccept: true });
  });

  it("does not send a refusal for an offer that expired meanwhile", () => {
    let tracks = declineOffer(trackOffers([], [offer(1, 2)], T0), 1, T0);
    tracks = trackOffers(tracks, [offer(1, 2)], T0 + 2000);
    expect(dueDeclines(tracks, Infinity)).toEqual([]);
    expect(offerCardState(tracks[0], T0 + 2000).kind).toBe("ended");
  });

  it("shows the offer again when the refusal fails", () => {
    let tracks = markDeclined(declineOffer(trackOffers([], [offer(1, 60)], T0), 1, T0), [1]);
    tracks = restoreOffer(tracks, 1);
    expect(visibleOffers(tracks, T0)).toHaveLength(1);
  });
});

describe("which refusals of Aceitar end the offer", () => {
  it("ends it for expired or taken offers, not for a dropped connection", () => {
    expect(acceptRefusalEndsOffer("Esta oferta expirou")).toBe(true);
    expect(acceptRefusalEndsOffer("Outro entregador já aceitou esta corrida.")).toBe(true);
    expect(acceptRefusalEndsOffer("Esta corrida não está mais disponível.")).toBe(true);
    expect(acceptRefusalEndsOffer("O pedido já foi aceito por outro entregador")).toBe(true);
    expect(acceptRefusalEndsOffer("Failed to fetch")).toBe(false);
    expect(acceptRefusalEndsOffer(undefined)).toBe(false);
  });
});
