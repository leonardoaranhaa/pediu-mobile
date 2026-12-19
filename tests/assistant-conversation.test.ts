import { describe, expect, it } from "vitest";
import {
  ASSISTANT_CONFIRMATION_DROPPED,
  ASSISTANT_CONVERSATION_LIMIT,
  assistantAnsweredLabel,
  assistantConversationKey,
  assistantHistory,
  parseAssistantConversation,
  serializeAssistantConversation,
  type ChatBubble,
} from "../lib/assistant-conversation";

const now = new Date("2026-12-06T12:00:00Z");

describe("assistant conversation kept on the phone (R2-63)", () => {
  it("keeps one conversation per account and role", () => {
    expect(assistantConversationKey(7, "customer")).toBe("pediu:assistant-chat:7:customer");
    expect(assistantConversationKey(null, "guest")).toBe("pediu:assistant-chat:visitante:guest");
    expect(assistantConversationKey(7, "merchant")).not.toBe(assistantConversationKey(8, "merchant"));
  });

  it("brings back the messages, cards and links, but never a confirmation", () => {
    const bubbles: ChatBubble[] = [
      { id: "1", role: "user", text: "Repetir último pedido" },
      {
        id: "2",
        role: "assistant",
        text: "Toque em Confirmar para repetir o último pedido.",
        cards: [{ title: "Forno", amount: "R$ 42,50", storeId: 2 }],
        pending: { token: "secret-token", summary: "Repetir o pedido 41" },
        navigation: { screen: "search", query: "pizza", label: "Ver na busca" },
      },
      { id: "3", role: "user", text: "e agora?", failed: "offline" },
    ];
    const restored = parseAssistantConversation(serializeAssistantConversation(bubbles, now), now);
    expect(restored).toHaveLength(3);
    expect(restored[1]).toMatchObject({
      cards: [{ title: "Forno", amount: "R$ 42,50", storeId: 2 }],
      navigation: { screen: "search", query: "pizza", label: "Ver na busca" },
    });
    expect(restored[1]?.pending).toBeUndefined();
    expect(JSON.stringify(restored)).not.toContain("secret-token");
    expect(restored[2]?.failed).toBe("offline");
  });

  it("stays small and starts over after a week or when damaged", () => {
    const many: ChatBubble[] = Array.from({ length: 50 }, (_, index) => ({
      id: String(index),
      role: index % 2 ? "assistant" : "user",
      text: "x".repeat(2000),
    }));
    const restored = parseAssistantConversation(serializeAssistantConversation(many, now), now);
    expect(restored).toHaveLength(ASSISTANT_CONVERSATION_LIMIT);
    expect(restored[0]?.id).toBe("20");
    expect(restored[0]?.text).toHaveLength(1000);
    const old = serializeAssistantConversation(many, new Date("2026-11-20T12:00:00Z"));
    expect(parseAssistantConversation(old, now)).toEqual([]);
    expect(parseAssistantConversation("{broken", now)).toEqual([]);
    expect(parseAssistantConversation(null, now)).toEqual([]);
  });

  it("sends only what reached the assistant as context", () => {
    const history = assistantHistory([
      { id: "1", role: "user", text: "oi" },
      { id: "2", role: "assistant", text: "Oi! Posso ajudar." },
      { id: "3", role: "user", text: "tá aí?", failed: "offline" },
      { id: "4", role: "assistant", text: "Muitas mensagens em pouco tempo.", local: true },
      { id: "5", role: "user", text: "Ver meus pedidos" },
    ]);
    expect(history).toEqual([
      { role: "user", content: "oi" },
      { role: "assistant", content: "Oi! Posso ajudar." },
      { role: "user", content: "Ver meus pedidos" },
    ]);
  });
});

describe("a reopened chat with a question that asked for Confirmar (QA R3-54)", () => {
  it("says the confirmation is no longer valid instead of keeping a dead prompt", () => {
    const raw = serializeAssistantConversation([
      {
        id: "a1",
        role: "assistant",
        text: "Toque em Confirmar para repetir o último pedido.",
        pending: { token: "x.1.y", summary: "Repetir" },
      },
    ]);
    const [restored] = parseAssistantConversation(raw);
    expect(restored.pending).toBeUndefined();
    expect(restored.confirmationDropped).toBe(true);
    expect(ASSISTANT_CONFIRMATION_DROPPED).toMatch(/não vale mais/);
  });
});

describe("a question already answered with Confirmar or Cancelar (QA R4-06)", () => {
  it("keeps what happened instead of buttons or the dropped notice", () => {
    const raw = serializeAssistantConversation([
      { id: "a1", role: "assistant", text: "Toque em Confirmar para repetir o último pedido.", answered: "confirmed" },
      { id: "a2", role: "assistant", text: "Toque em Confirmar para repetir o último pedido.", answered: "cancelled" },
    ]);
    const [confirmed, cancelled] = parseAssistantConversation(raw);
    expect(confirmed.answered).toBe("confirmed");
    expect(confirmed.confirmationDropped).toBeFalsy();
    expect(cancelled.answered).toBe("cancelled");
    expect(assistantAnsweredLabel("confirmed")).toBe("Confirmado.");
    expect(assistantAnsweredLabel("cancelled")).toBe("Cancelado.");
  });
});
