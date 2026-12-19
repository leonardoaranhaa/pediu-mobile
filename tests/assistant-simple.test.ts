import { afterEach, describe, expect, it, vi } from "vitest";

// The AI model is off here on purpose: QA runs without a key (R2-16).
const model = vi.hoisted(() => ({ configured: false }));

vi.mock("../server/_core/openai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/_core/openai")>()),
  openAiConfigured: () => model.configured,
  openAiToolStep: vi.fn(),
}));

import { openAiToolStep } from "../server/_core/openai";
import * as db from "../server/db";
import { runAssistantChat } from "../server/assistant";
import { simpleIntent } from "../server/assistant-simple";
import { resetAssistantConfirmationsForTests } from "../server/assistant-confirmations";
import { appRouter } from "../server/routers";

const customer = { id: 7, role: "user", email: "cliente@example.com", name: "Cliente" };
const merchant = { id: 8, role: "merchant", email: "loja@example.com", name: "Loja" };

const catalog = {
  items: [
    {
      id: 1,
      name: "Pizza calabresa",
      storeName: "Forno",
      storeId: 2,
      storeOpen: true,
      available: 1,
      category: "Salgados",
      price: "30.00",
      storeKind: "restaurant",
    },
    {
      id: 3,
      name: "Bolo",
      storeName: "Doce Lar",
      storeId: 3,
      storeOpen: false,
      available: 1,
      category: "Doces",
      price: "10.00",
      storeKind: "restaurant",
    },
  ],
  hasMore: false,
  nextCursor: null,
};

function ask(content: string, user: typeof customer | null = null) {
  return runAssistantChat({ user, messages: [{ role: "user", content }], cart: [] });
}

describe("assistant suggestions without the AI model (simple mode)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(openAiToolStep).mockReset();
    resetAssistantConfirmationsForTests();
    model.configured = false;
  });

  it("understands every suggestion chip and the usual short questions", () => {
    expect(simpleIntent("O que tem perto?", "customer")).toEqual({ kind: "nearby" });
    expect(simpleIntent("Ver meus pedidos", "customer")).toEqual({ kind: "orders" });
    expect(simpleIntent("Cadê meu pedido?", "customer")).toEqual({ kind: "orders" });
    expect(simpleIntent("Repetir último pedido", "customer")).toEqual({ kind: "repeat" });
    expect(simpleIntent("O que tem na sacola?", "customer")).toEqual({ kind: "cart" });
    expect(simpleIntent("Meus cupons", "customer")).toEqual({ kind: "coupons" });
    expect(simpleIntent("Quero uma pizza", "customer")).toEqual({ kind: "search", query: "pizza" });
    expect(simpleIntent("Buscar pizza", "guest")).toEqual({ kind: "search", query: "pizza" });
    expect(simpleIntent("Doces perto de mim", "guest")).toEqual({ kind: "search", query: "doces" });
    expect(simpleIntent("oi, tá aí?", "customer")).toEqual({ kind: "greeting" });
    expect(simpleIntent("Quero falar com o suporte", "customer")).toEqual({ kind: "help" });
    expect(simpleIntent("Pedidos de agora", "merchant")).toEqual({ kind: "orders" });
    expect(simpleIntent("Vendas de hoje", "merchant")).toEqual({ kind: "sales" });
    expect(simpleIntent("Pausar a loja", "merchant")).toEqual({ kind: "store_switch" });
    expect(simpleIntent("Entregas para mim", "courier")).toEqual({ kind: "deliveries" });
    expect(simpleIntent("Ficar disponível", "courier")).toEqual({ kind: "availability" });
  });

  it("searches the catalog for a visitor and links to the search screen", async () => {
    const search = vi.spyOn(db, "searchAvailableProducts").mockResolvedValue(catalog as never);
    const turn = await ask("Buscar pizza");
    expect(search).toHaveBeenCalledWith(expect.objectContaining({ query: "pizza" }));
    expect(turn.simple).toBe(true);
    expect(turn.cards[0]).toMatchObject({ title: "Pizza calabresa", productId: 1, storeId: 2 });
    expect(turn.navigation).toMatchObject({ screen: "search", query: "pizza", label: "Ver na busca" });
    expect(turn.reply).not.toMatch(/não está disponível/);
    expect(openAiToolStep).not.toHaveBeenCalled();
  });

  it("lists the open stores for 'O que tem perto?'", async () => {
    vi.spyOn(db, "searchAvailableProducts").mockResolvedValue(catalog as never);
    const turn = await ask("O que tem perto?");
    expect(turn.reply).toBe("Forno está aberta.");
    expect(turn.cards.map((card) => card.title)).toEqual(["Forno"]);
    expect(turn.navigation?.screen).toBe("search");
  });

  it("shows the customer's orders with a way to open them", async () => {
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["customer"]);
    vi.spyOn(db, "listOrdersForCustomer").mockResolvedValue([
      { id: 41, customerId: 7, storeName: "Forno", total: "42.50", status: "Entregue" },
      { id: 42, customerId: 7, storeName: "Forno", total: "10.00", status: "Pendente" },
      { id: 43, customerId: 7, storeName: "Forno", total: "10.00", status: "Pendente", pixPending: true },
    ] as never);
    const turn = await ask("Ver meus pedidos", customer);
    expect(turn.cards[0]).toMatchObject({ title: "Forno", amount: "R$ 42,50", badge: "Pedido entregue" });
    // Same names as the tracking screen, not the raw "Pendente" (QA R6-02).
    expect(turn.cards.map((card) => card.badge)).toEqual(["Pedido entregue", "Pedido recebido", "Aguardando PIX"]);
    expect(turn.navigation).toMatchObject({ screen: "orders" });
    expect(turn.simple).toBe(true);
  });

  it("asks a visitor to sign in to see orders", async () => {
    const turn = await ask("Ver meus pedidos");
    expect(turn.reply).toMatch(/Entre na sua conta/);
    expect(turn.navigation).toMatchObject({ screen: "login" });
  });

  it("answers common questions without turning them into a search (QA R3-55)", async () => {
    expect(simpleIntent("quanto tempo falta pra chegar?", "customer")).toEqual({ kind: "orders" });
    expect(simpleIntent("obrigada!", "customer")).toEqual({ kind: "thanks" });
    expect(simpleIntent("qual o horário da Loja Simulada 2?", "customer")).toEqual({
      kind: "store_hours",
      query: "simulada",
      number: "2",
    });
    expect((await ask("obrigada!", customer)).reply).toMatch(/De nada/);
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["customer"]);
    vi.spyOn(db, "searchAvailableProducts").mockResolvedValue(catalog as never);
    const hours = await ask("que horas o Forno abre?", customer);
    expect(hours.reply).toBe("Forno está aberta agora. A loja ainda não informou os horários no Pediu.");
    expect(hours.cards).toHaveLength(1);
  });

  it("prepares 'Repetir último pedido' and waits for Confirmar", async () => {
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["customer"]);
    vi.spyOn(db, "listOrdersForCustomer").mockResolvedValue([
      { id: 41, customerId: 7, storeId: 2, storeName: "Forno", total: "42.50", status: "Entregue", fulfillmentMode: "delivery" },
    ] as never);
    vi.spyOn(db, "getOrderItems").mockResolvedValue([
      { productId: 1, quantity: 1, unitPrice: "39.50", note: null },
    ] as never);
    vi.spyOn(db, "listCustomerAddresses").mockResolvedValue([
      { id: 6, street: "Rua A", number: "10", isDefault: 1 },
    ] as never);
    vi.spyOn(db, "getPaymentForOrder").mockResolvedValue({ id: 9, method: "cash" } as never);
    vi.spyOn(appRouter, "createCaller").mockReturnValue({
      pediu: { checkout: { quote: async () => ({ total: "45.00" }) } },
    } as never);
    const create = vi.spyOn(db, "createOrderWithPayment");
    const turn = await ask("Repetir último pedido", customer);
    expect(turn.reply).toMatch(/Confirmar/);
    // Before Confirmar: a new order, with payment, address and the price of now (R3-52).
    expect(turn.reply).toMatch(/pedido novo/);
    expect(turn.reply).toMatch(/dinheiro/);
    expect(turn.reply).toMatch(/Rua A, 10/);
    expect(turn.reply).toMatch(/R\$ 45,00/);
    expect(turn.pendingConfirmation?.token).toBeTruthy();
    expect(turn.pendingConfirmation?.summary).toMatch(/Forno/);
    expect(create).not.toHaveBeenCalled();
  });

  it("lists the coupons on offer", async () => {
    const list = vi.spyOn(db, "listActiveCoupons").mockResolvedValue([
      {
        id: 1,
        code: "BEMVINDO10",
        type: "percentage",
        value: "10.00",
        minSubtotal: "20.00",
        maxDiscount: "15.00",
      },
    ] as never);
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["customer"]);
    const turn = await ask("Meus cupons", customer);
    expect(list).toHaveBeenCalledWith(6, 7);
    expect(turn.cards[0]).toMatchObject({
      title: "10% de desconto até R$ 15,00",
      subtitle: "Código BEMVINDO10",
    });
    expect(turn.navigation).toMatchObject({ screen: "coupons" });
  });

  it("answers the merchant's 'Vendas de hoje' from the store's data", async () => {
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["merchant"]);
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue({ id: 3, isOpen: 1 } as never);
    vi.spyOn(db, "listOrdersForStore").mockResolvedValue([
      { id: 1, status: "Entregue", total: "30.00", createdAt: new Date() },
    ] as never);
    vi.spyOn(db, "listSalesForStore").mockResolvedValue([] as never);
    const turn = await runAssistantChat({
      user: merchant,
      messages: [{ role: "user", content: "Vendas de hoje" }],
      cart: [],
    });
    expect(turn.reply).toMatch(/R\$ 30,00/);
  });

  it("says what it understands when the question needs the AI model", async () => {
    vi.spyOn(db, "searchAvailableProducts").mockResolvedValue({ items: [], hasMore: false, nextCursor: null } as never);
    const turn = await ask("qual a capital da frança");
    expect(turn.reply).toMatch(/Não encontrei/);
    expect(turn.reply).toMatch(/nome de um prato ou de uma loja/);
    expect(turn.reply).not.toMatch(/não está disponível/);
  });

  it("falls back to the simple mode when the model fails before doing anything", async () => {
    model.configured = true;
    vi.mocked(openAiToolStep).mockRejectedValue(new Error("quota"));
    vi.spyOn(db, "getPlatformSettings").mockResolvedValue(null as never);
    vi.spyOn(db, "searchAvailableProducts").mockResolvedValue(catalog as never);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const turn = await ask("Buscar pizza");
    expect(turn.simple).toBe(true);
    expect(turn.cards[0]?.title).toBe("Pizza calabresa");
  });

  it("tells the app whether the AI model is on", async () => {
    const caller = appRouter.createCaller({ user: null } as never);
    await expect(caller.pediu.assistant.status()).resolves.toEqual({ smart: false });
    model.configured = true;
    await expect(caller.pediu.assistant.status()).resolves.toEqual({ smart: true });
  });
});

describe("todayHoursLabel (QA R3-55)", () => {
  it("says today's hours, a day off, or nothing without a schedule", async () => {
    const { todayHoursLabel } = await import("../shared/pilot-ops");
    const hours = JSON.stringify({ "1": { open: "11:00", close: "23:00" }, "0": { open: "11:00", close: "23:00", closed: true } });
    expect(todayHoursLabel(hours, new Date(2026, 11, 14, 12))).toBe("hoje das 11:00 às 23:00");
    expect(todayHoursLabel(hours, new Date(2026, 11, 13, 12))).toBe("hoje não abre");
    expect(todayHoursLabel(null)).toBeNull();
  });
});
