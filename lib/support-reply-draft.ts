/**
 * The admin's unsent reply to a support ticket, saved on the device so going to
 * the background and reopening the app does not lose it (QA R2-102). For a day;
 * cleared when the reply is sent or the field is emptied.
 */
export const SUPPORT_REPLY_DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const supportReplyDraftKey = (userId: number) => `pediu:admin-support-reply:${userId}:v1`;

export type SupportReplyDraft = { ticketId: number; body: string };

export function serializeSupportReplyDraft(draft: SupportReplyDraft, now = Date.now()): string {
  return JSON.stringify({ ticketId: draft.ticketId, body: draft.body, savedAt: now });
}

/** The saved reply, or null when there is none, it is old or it is broken. */
export function parseSupportReplyDraft(raw: string | null | undefined, now = Date.now()): SupportReplyDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { ticketId?: unknown; body?: unknown; savedAt?: unknown };
    const ticketId = Number(value.ticketId);
    const savedAt = Number(value.savedAt);
    if (!Number.isInteger(ticketId) || ticketId <= 0) return null;
    if (typeof value.body !== "string" || !value.body.trim()) return null;
    if (!Number.isFinite(savedAt) || now - savedAt > SUPPORT_REPLY_DRAFT_MAX_AGE_MS) return null;
    return { ticketId, body: value.body.slice(0, 4000) };
  } catch {
    return null;
  }
}
