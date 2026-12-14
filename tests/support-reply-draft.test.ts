import { describe, expect, it } from "vitest";
import {
  parseSupportReplyDraft,
  serializeSupportReplyDraft,
  SUPPORT_REPLY_DRAFT_MAX_AGE_MS,
  supportReplyDraftKey,
} from "../lib/support-reply-draft";

describe("admin support reply kept on the device (QA R2-102)", () => {
  const now = Date.parse("2026-12-14T12:00:00Z");
  it("brings back the ticket and the text", () => {
    const raw = serializeSupportReplyDraft({ ticketId: 7, body: "Olá, já verificamos" }, now - 60_000);
    expect(parseSupportReplyDraft(raw, now)).toEqual({ ticketId: 7, body: "Olá, já verificamos" });
    expect(supportReplyDraftKey(3)).toBe("pediu:admin-support-reply:3:v1");
  });
  it("drops old, empty or broken drafts", () => {
    expect(parseSupportReplyDraft(serializeSupportReplyDraft({ ticketId: 7, body: "x" }, now - SUPPORT_REPLY_DRAFT_MAX_AGE_MS - 1), now)).toBeNull();
    expect(parseSupportReplyDraft(serializeSupportReplyDraft({ ticketId: 7, body: "   " }, now), now)).toBeNull();
    expect(parseSupportReplyDraft("{", now)).toBeNull();
    expect(parseSupportReplyDraft(null, now)).toBeNull();
  });
});
