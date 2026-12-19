import { afterEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import * as push from "../server/push";
import { orderVisibleToStore } from "../server/pix-lifecycle";
import { STORE_NEVER_ACCEPTED_REASON } from "../shared/pilot-ops";
import {
  CUSTOMER_CANCELLED_REASON,
  PIX_NOT_PAID_REASON,
  STORE_REFUSAL_REASONS,
  storeCancelLine,
  storeRefusalReason,
} from "../shared/order-cancel";

const merchant = {
  id: 10,
  openId: "merchant-10",
  name: "Loja Teste",
  email: "loja@test.local",
  loginMethod: "test",
  role: "merchant" as const,
  lastSignedIn: new Date(),
};

const pending = {
  id: 101,
  customerId: 20,
  storeId: 7,
  total: "35.00",
  status: "Pendente" as const,
  fulfillmentMode: "delivery",
  createdAt: new Date(),
  updatedAt: new Date(),
};

function storeRefuses() {
  vi.spyOn(db, "getOrderForUser").mockResolvedValue(pending as any);
  vi.spyOn(db, "getStoreForOwner").mockResolvedValue({ id: 7, ownerId: 10 } as any);
  vi.spyOn(db, "cancelPendingPaymentForOrder").mockResolvedValue(undefined as any);
  const transition = vi
    .spyOn(db, "transitionOrderStatus")
    .mockResolvedValue({ changed: true, status: "Cancelado" });
  const notify = vi.spyOn(push, "sendPushToUser").mockResolvedValue({ sent: 0 });
  return { transition, notify, caller: appRouter.createCaller({ user: merchant } as any) };
}

describe("the store refuses an order with a reason the customer reads", () => {
  afterEach(() => vi.restoreAllMocks());

  it("saves the chosen reason with the cancellation and tells the customer", async () => {
    const { transition, notify, caller } = storeRefuses();
    await caller.pediu.orders.status({
      orderId: 101,
      status: "Cancelado",
      reason: "Cozinha cheia agora",
    });
    expect(transition).toHaveBeenCalledWith(
      101,
      "Cancelado",
      "Pendente",
      "A loja recusou o pedido. Motivo: Cozinha cheia agora.",
    );
    expect(notify).toHaveBeenCalledWith(
      20,
      "Atualização do pedido",
      "Pedido #101: A loja recusou o pedido. Motivo: Cozinha cheia agora.",
      { type: "order", orderId: 101, status: "Cancelado" },
    );
  });

  it("still says the store refused when no reason was picked", async () => {
    const { transition, caller } = storeRefuses();
    await caller.pediu.orders.status({ orderId: 101, status: "Cancelado" });
    expect(transition).toHaveBeenCalledWith(101, "Cancelado", "Pendente", "A loja recusou o pedido.");
  });

  it("does not attach a reason to other status changes", async () => {
    const { transition, caller } = storeRefuses();
    transition.mockResolvedValue({ changed: true, status: "Aceito" });
    await caller.pediu.orders.status({ orderId: 101, status: "Aceito", reason: "ignorado" });
    expect(transition).toHaveBeenCalledWith(101, "Aceito", "Pendente");
  });

  it("rejects a reason longer than the field holds", async () => {
    const { transition, caller } = storeRefuses();
    await expect(
      caller.pediu.orders.status({ orderId: 101, status: "Cancelado", reason: "x".repeat(121) }),
    ).rejects.toThrow();
    expect(transition).not.toHaveBeenCalled();
  });

  it("marks a cancellation by the customer as theirs", async () => {
    vi.spyOn(db, "getOrderForUser").mockResolvedValue(pending as any);
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue(undefined as any);
    vi.spyOn(db, "cancelPendingPaymentForOrder").mockResolvedValue(undefined as any);
    vi.spyOn(db, "getStoreById").mockResolvedValue(undefined as any);
    const transition = vi
      .spyOn(db, "transitionOrderStatus")
      .mockResolvedValue({ changed: true, status: "Cancelado" });
    await appRouter
      .createCaller({ user: { ...merchant, id: 20, role: "user" } } as any)
      .pediu.orders.status({ orderId: 101, status: "Cancelado" });
    expect(transition).toHaveBeenCalledWith(101, "Cancelado", "Pendente", CUSTOMER_CANCELLED_REASON);
  });
});

describe("cancel reasons as the store reads them", () => {
  it("explains an automatic cancellation instead of a bare 'closed'", () => {
    expect(storeCancelLine(STORE_NEVER_ACCEPTED_REASON)).toBe(
      "Cancelado automaticamente: o prazo para aceitar acabou.",
    );
    expect(storeCancelLine(CUSTOMER_CANCELLED_REASON)).toBe("O cliente cancelou o pedido.");
    expect(storeCancelLine(PIX_NOT_PAID_REASON)).toBe("Cancelado: o cliente não pagou o PIX.");
    expect(storeCancelLine(storeRefusalReason(STORE_REFUSAL_REASONS[0]))).toBe(
      "Você recusou este pedido. Motivo: Acabou um item do pedido.",
    );
    expect(storeCancelLine(storeRefusalReason(""))).toBe("Você recusou este pedido.");
    expect(storeCancelLine(null)).toBe("Pedido cancelado.");
  });

  it("keeps a typed reason on one tidy line", () => {
    expect(storeRefusalReason("  sem   gás!! ")).toBe("A loja recusou o pedido. Motivo: sem gás.");
    expect(storeRefusalReason("a".repeat(300)).length).toBeLessThanOrEqual(255);
  });
});

describe("a PIX that was never paid never reaches the store", () => {
  it("hides waiting, expired and failed PIX orders", () => {
    expect(orderVisibleToStore({ method: "pix", status: "pending" })).toBe(false);
    expect(orderVisibleToStore({ method: "pix", status: "cancelled" })).toBe(false);
    expect(orderVisibleToStore({ method: "pix", status: "failed" })).toBe(false);
    expect(orderVisibleToStore({ method: "pix", status: "paid" })).toBe(true);
    expect(orderVisibleToStore({ method: "cash", status: "cancelled" })).toBe(true);
  });

  it("filters the store list the same way in SQL", () => {
    const query = new PgDialect().sqlToQuery(db.storeVisibleOrdersWhere(7)!);
    const text = query.sql.replace(/\s+/g, " ");
    expect(text).toContain("not exists (select 1 from \"pediu_payments\"");
    expect(text).toMatch(/or exists \(select 1 from "pediu_payments" .* = 'pix' and "pediu_payments"\."status" = 'paid'\)/);
    expect(query.params).toContain(7);
  });
});
