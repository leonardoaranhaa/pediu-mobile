/**
 * The assistant conversation kept on the phone, so closing the chat or the
 * app does not erase it (QA R2-63). Pure helpers only: reading and writing
 * AsyncStorage lives in hooks/use-assistant-conversation.ts.
 *
 * One conversation per account (and per role in the chat), small, and
 * cleared on sign-out. Confirmations are not kept: their token expires, and
 * an old "Confirmar" must not repeat an order days later.
 */
import type { AssistantCard, AssistantNavigation, AssistantPending } from "../shared/assistant";

export type ChatBubble = {
  id: string;
  role: "user" | "assistant";
  text: string;
  cards?: AssistantCard[];
  pending?: AssistantPending | null;
  navigation?: AssistantNavigation;
  /** The person's message did not reach the assistant: no internet, or an error. */
  failed?: "offline" | "error";
  /** Said by the app (an error, a notice), not by the assistant: never sent as history. */
  local?: boolean;
  /**
   * The bubble asked for Confirmar, but confirmations are not kept on the
   * phone: a reopened chat says the question is no longer valid instead of
   * "Toque em Confirmar" with no button (QA R3-54).
   */
  confirmationDropped?: boolean;
  /** Confirmar or Cancelar was used: the buttons give way to what happened (QA R4-06). */
  answered?: "confirmed" | "cancelled";
};

/** Said where the buttons were, once the question was answered (QA R4-06). */
export function assistantAnsweredLabel(answered: "confirmed" | "cancelled") {
  return answered === "confirmed" ? "Confirmado." : "Cancelado.";
}

/** Said under a reopened question whose Confirmar was not kept (QA R3-54). */
export const ASSISTANT_CONFIRMATION_DROPPED =
  "Esta confirmação não vale mais. Se ainda quiser, peça de novo.";

export const ASSISTANT_CONVERSATION_PREFIX = "pediu:assistant-chat:";
/** Bubbles kept on the phone. */
export const ASSISTANT_CONVERSATION_LIMIT = 30;
/** An older conversation starts over. */
export const ASSISTANT_CONVERSATION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const TEXT_LIMIT = 1000;
const CARD_LIMIT = 8;
/** Messages sent to the server as context (the server reads at most 12). */
const HISTORY_LIMIT = 12;

export function assistantConversationKey(userId: number | null | undefined, audience: string) {
  return `${ASSISTANT_CONVERSATION_PREFIX}${userId ?? "visitante"}:${audience}`;
}

function cleanText(value: unknown, limit = TEXT_LIMIT) {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

function cleanCard(value: unknown): AssistantCard | null {
  if (!value || typeof value !== "object") return null;
  const card = value as Record<string, unknown>;
  const title = cleanText(card.title, 160);
  if (!title) return null;
  const out: AssistantCard = { title };
  if (typeof card.subtitle === "string") out.subtitle = cleanText(card.subtitle, 160);
  if (typeof card.amount === "string") out.amount = cleanText(card.amount, 40);
  if (typeof card.badge === "string") out.badge = cleanText(card.badge, 60);
  if (Number.isInteger(card.storeId)) out.storeId = card.storeId as number;
  if (Number.isInteger(card.productId)) out.productId = card.productId as number;
  if (Number.isInteger(card.orderId)) out.orderId = card.orderId as number;
  return out;
}

function cleanNavigation(value: unknown): AssistantNavigation | undefined {
  if (!value || typeof value !== "object") return undefined;
  const nav = value as Record<string, unknown>;
  const label = cleanText(nav.label, 80);
  if (typeof nav.screen !== "string" || !label) return undefined;
  const out: AssistantNavigation = { screen: nav.screen as AssistantNavigation["screen"], label };
  if (Number.isInteger(nav.orderId)) out.orderId = nav.orderId as number;
  if (typeof nav.query === "string") out.query = cleanText(nav.query, 120);
  return out;
}

function cleanBubble(value: unknown): ChatBubble | null {
  if (!value || typeof value !== "object") return null;
  const bubble = value as Record<string, unknown>;
  if (bubble.role !== "user" && bubble.role !== "assistant") return null;
  const text = cleanText(bubble.text);
  if (!text) return null;
  const out: ChatBubble = {
    id: cleanText(bubble.id, 64) || `${Math.random().toString(16).slice(2)}`,
    role: bubble.role,
    text,
  };
  const cards = Array.isArray(bubble.cards)
    ? bubble.cards.slice(0, CARD_LIMIT).map(cleanCard).filter((card): card is AssistantCard => Boolean(card))
    : [];
  if (cards.length) out.cards = cards;
  const navigation = cleanNavigation(bubble.navigation);
  if (navigation) out.navigation = navigation;
  if (bubble.failed === "offline" || bubble.failed === "error") out.failed = bubble.failed;
  if (bubble.local === true) out.local = true;
  if (bubble.confirmationDropped === true) out.confirmationDropped = true;
  if (bubble.answered === "confirmed" || bubble.answered === "cancelled") out.answered = bubble.answered;
  return out;
}

/** What goes to the phone: the last bubbles, without confirmations. */
export function serializeAssistantConversation(bubbles: ChatBubble[], now = new Date()): string {
  const kept = bubbles
    .slice(-ASSISTANT_CONVERSATION_LIMIT)
    .map((bubble) =>
      cleanBubble({
        ...bubble,
        pending: undefined,
        confirmationDropped: bubble.confirmationDropped || Boolean(bubble.pending),
      }),
    )
    .filter((bubble): bubble is ChatBubble => Boolean(bubble));
  return JSON.stringify({ version: 1, savedAt: now.toISOString(), bubbles: kept });
}

/** The saved conversation, or [] when there is none, it is damaged or too old. */
export function parseAssistantConversation(raw: string | null | undefined, now = new Date()): ChatBubble[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { version?: unknown; savedAt?: unknown; bubbles?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.bubbles)) return [];
    const savedAt = typeof parsed.savedAt === "string" ? Date.parse(parsed.savedAt) : NaN;
    if (!Number.isFinite(savedAt) || now.getTime() - savedAt > ASSISTANT_CONVERSATION_MAX_AGE_MS) return [];
    return parsed.bubbles
      .slice(-ASSISTANT_CONVERSATION_LIMIT)
      .map(cleanBubble)
      .filter((bubble): bubble is ChatBubble => Boolean(bubble));
  } catch {
    return [];
  }
}

/**
 * The context sent with a new message: what the person and the assistant
 * said, without the app's own notices and without messages that never
 * reached the assistant.
 */
export function assistantHistory(bubbles: ChatBubble[]) {
  return bubbles
    .filter((bubble) => !bubble.local && !bubble.failed)
    .slice(-HISTORY_LIMIT)
    .map((bubble) => ({ role: bubble.role, content: bubble.text.slice(0, TEXT_LIMIT) }));
}
