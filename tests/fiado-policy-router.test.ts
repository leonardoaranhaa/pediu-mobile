import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";

const merchant = {
  id: 10,
  openId: "merchant-10",
  name: "Loja Teste",
  email: "loja@test.local",
  loginMethod: "test",
  role: "merchant" as const,
  lastSignedIn: new Date(),
};

const customerUser = {
  id: 20,
  openId: "customer-20",
  name: "Cliente",
  email: "cliente@test.local",
  loginMethod: "test",
  role: "user" as const,
  lastSignedIn: new Date(),
};

const store = { id: 7, ownerId: 10, name: "Loja Teste" };

const account = {
  id: 301,
  storeId: 7,
  userId: 20,
  name: "Cliente",
  phone: null,
  notes: null,
  creditLimit: "150.00",
  balance: "40.00",
  status: "active",
  dueDay: 10,
  inviteCode: null,
  inviteExpiresAt: null,
  acceptedAt: new Date("2026-12-01T12:00:00Z"),
  createdAt: new Date("2026-11-01T12:00:00Z"),
};

describe("fiado policy routes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("the store gets an invite code for its own customer", async () => {
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue(store as any);
    const setInvite = vi.spyOn(db, "setFiadoInvite").mockResolvedValue(undefined);
    const caller = appRouter.createCaller({ user: merchant } as any);
    const result = await caller.pediu.clients.invite({ customerId: 301 });
    expect(result.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(setInvite).toHaveBeenCalledWith(7, 301, result.code, expect.any(Date));
  });

  it("the customer reads the rules before accepting", async () => {
    vi.spyOn(db, "getFiadoInvite").mockResolvedValue({
      customerId: 301,
      storeId: 7,
      storeName: "Mercado Bom",
      customerName: "Cliente",
      creditLimit: "150.00",
      dueDay: 10,
      lateFeePercent: 2,
    });
    const caller = appRouter.createCaller({ user: customerUser } as any);
    const preview = await caller.pediu.fiado.previewInvite({ code: "abc-234" });
    expect(db.getFiadoInvite).toHaveBeenCalledWith("ABC234");
    expect(preview.rules.join(" ")).toContain("Mercado Bom");
  });

  it("accepting needs the rules to be accepted", async () => {
    const accept = vi
      .spyOn(db, "acceptFiadoInvite")
      .mockResolvedValue({ customerId: 301, storeId: 7 });
    const caller = appRouter.createCaller({ user: customerUser } as any);
    await expect(
      caller.pediu.fiado.acceptInvite({ code: "ABC234", acceptedRules: false as any }),
    ).rejects.toThrow();
    await caller.pediu.fiado.acceptInvite({ code: "ABC234", acceptedRules: true });
    expect(accept).toHaveBeenCalledWith(20, "ABC234");
  });

  it("a PIX payment cannot go above what the customer owes", async () => {
    vi.spyOn(db, "getFiadoAccountForUser").mockResolvedValue({
      customer: account,
      storeName: "Mercado Bom",
    } as any);
    const create = vi.spyOn(db, "createFiadoPayment");
    const caller = appRouter.createCaller({ user: customerUser } as any);
    await expect(
      caller.pediu.fiado.pay({ accountId: 301, amount: "50.00" }),
    ).rejects.toThrow("passa do que você deve");
    expect(create).not.toHaveBeenCalled();
  });

  it("the customer only reads their own statement", async () => {
    vi.spyOn(db, "getFiadoAccountForUser").mockResolvedValue(undefined);
    const caller = appRouter.createCaller({ user: customerUser } as any);
    await expect(caller.pediu.fiado.statement({ accountId: 999 })).rejects.toThrow(
      "não encontrada",
    );
  });

  it("the store keeps the late fee at 2% or less", async () => {
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue(store as any);
    const caller = appRouter.createCaller({ user: merchant } as any);
    await expect(caller.pediu.credit.setLateFee({ percent: 5 })).rejects.toThrow();
  });

  it("shows the store which accounts are overdue and the suggested limit", async () => {
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue(store as any);
    vi.spyOn(db, "listCustomersForStore").mockResolvedValue([account] as any);
    vi.spyOn(db, "listFiadoLedgerByCustomer").mockResolvedValue(
      new Map([
        [
          301,
          [
            {
              id: 1,
              type: "credit",
              amount: "40.00",
              createdAt: new Date("2026-10-05T15:00:00Z"),
            },
          ],
        ],
      ]) as any,
    );
    const caller = appRouter.createCaller({ user: merchant } as any);
    const [row] = await caller.pediu.clients.mine();
    expect(row.linked).toBe(true);
    expect(row.fiado.overdue).toBe(true);
    expect(row.suggestedLimit).toBe("150.00");
  });
});
