import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A small in-memory stand-in for Drizzle, so the real queries of server/db.ts
 * run without Postgres. Reads return every row stored for the table (filters
 * are not evaluated, each test stores only the rows that match), inserts keep
 * their row, updates apply to every row of the table.
 */
const fake = vi.hoisted(() => {
  type Row = Record<string, unknown>;
  const tables = new Map<unknown, Row[]>();
  const writes: { kind: "insert" | "update"; table: unknown; values: Row }[] = [];
  const rowsOf = (table: unknown) => {
    if (!tables.has(table)) tables.set(table, []);
    return tables.get(table)!;
  };
  function read() {
    let table: unknown;
    const chain: Record<string, unknown> = {
      from(source: unknown) {
        table = source;
        return chain;
      },
      innerJoin: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: () => chain,
      for: () => chain,
      then(resolve: (rows: Row[]) => unknown, reject: (error: unknown) => unknown) {
        return Promise.resolve(rowsOf(table).map((row) => ({ ...row }))).then(resolve, reject);
      },
    };
    return chain;
  }
  const db: Record<string, unknown> = {
    select: () => read(),
    insert: (table: unknown) => ({
      values(values: Row) {
        const row = { id: rowsOf(table).length + 1, ...values };
        rowsOf(table).push(row);
        writes.push({ kind: "insert", table, values });
        const done = Promise.resolve([{ id: row.id }]);
        return Object.assign(done, { returning: () => done });
      },
    }),
    update: (table: unknown) => ({
      set: (values: Row) => ({
        where() {
          const rows = rowsOf(table);
          for (const row of rows) Object.assign(row, values);
          writes.push({ kind: "update", table, values });
          return Promise.resolve({ count: rows.length });
        },
      }),
    }),
    transaction: (work: (tx: unknown) => unknown) => work(db),
  };
  return {
    db,
    writes,
    set(table: unknown, rows: Row[]) {
      tables.set(table, rows);
    },
    rows: rowsOf,
    reset() {
      tables.clear();
      writes.length = 0;
    },
  };
});

vi.mock("drizzle-orm/postgres-js", () => ({ drizzle: () => fake.db }));
vi.mock("postgres", () => ({ default: () => ({ end: async () => undefined }) }));

import {
  deliveryAssignments,
  deliveryEvents,
  deliveryOffers,
  orders,
  payments,
  users,
} from "../drizzle/schema";
import * as db from "../server/db";
import * as push from "../server/push";
import { appRouter } from "../server/routers";
import { COURIER_AT_STORE_EVENT } from "../shared/pilot-ops";

const merchant = {
  id: 10,
  openId: "merchant-10",
  name: "Loja Simulada",
  email: "loja@test.local",
  loginMethod: "test",
  role: "merchant" as const,
  lastSignedIn: new Date(),
};
const courier = { ...merchant, id: 30, openId: "courier-30", name: "Carlos Lima", role: "courier" as const };

function order(id: number, status: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    customerId: 20,
    storeId: 7,
    status,
    total: "35.00",
    fulfillmentMode: "delivery",
    deliveryAddress: "Rua Teste, 10",
    deliveryCode: "4821",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...extra,
  } as any;
}

function assignment(orderId: number, status: string) {
  return { id: 500 + orderId, orderId, courierId: 30, courierName: "Carlos Lima", status };
}

describe("seller order list shows the courier of each delivery", () => {
  beforeAll(() => vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/pediu_test"));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => {
    fake.reset();
    fake.set(users, [{ id: 20, name: "Cliente Teste" }]);
    fake.set(payments, []);
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue({ id: 7, ownerId: 10 } as any);
  });
  afterEach(() => vi.restoreAllMocks());

  async function storeList(rows: any[]) {
    vi.spyOn(db, "listOrdersForStore").mockResolvedValue(rows);
    const list = await appRouter.createCaller({ user: merchant } as any).pediu.orders.storeMine();
    return new Map(list.map((row) => [row.id, row]));
  }

  it("names the courier on the way, then at the store with the arrival time", async () => {
    const arrivedAt = new Date("2026-11-30T18:12:00.000Z");
    fake.set(deliveryAssignments, [assignment(101, "assigned"), assignment(102, "arrived")]);
    fake.set(deliveryEvents, [{ orderId: 102, eventType: COURIER_AT_STORE_EVENT, createdAt: arrivedAt }]);
    const list = await storeList([order(101, "Pronto"), order(102, "Pronto")]);

    expect(list.get(101)).toMatchObject({
      courierStage: "to_store",
      courierName: "Carlos Lima",
      courierArrivedAt: null,
    });
    expect(list.get(102)).toMatchObject({
      courierStage: "at_store",
      courierName: "Carlos Lima",
      courierArrivedAt: arrivedAt,
    });
  });

  it("keeps offering the call only while nobody took the ride", async () => {
    fake.set(deliveryOffers, [
      { orderId: 103, status: "pending", expiresAt: new Date(Date.now() + 60_000) },
      { orderId: 104, status: "pending", expiresAt: new Date(Date.now() - 60_000) },
    ]);
    const list = await storeList([order(103, "Pronto"), order(104, "Pronto")]);

    expect(list.get(103)?.courierStage).toBe("searching");
    expect(list.get(104)?.courierStage).toBe("waiting");
    expect(list.get(104)?.courierName).toBeNull();
  });

  it("shows the order out for delivery and stays quiet for pickup and kitchen orders", async () => {
    fake.set(deliveryAssignments, [assignment(105, "in_transit")]);
    const list = await storeList([
      order(105, "A caminho"),
      order(106, "Preparando"),
      order(107, "Pronto", { fulfillmentMode: "pickup" }),
    ]);

    expect(list.get(105)?.courierStage).toBe("to_customer");
    expect(list.get(106)?.courierStage).toBe("none");
    expect(list.get(107)?.courierStage).toBe("none");
  });

  it("still hides the delivery code from the store", async () => {
    const list = await storeList([order(101, "Pronto")]);
    expect(JSON.stringify([...list.values()])).not.toContain("4821");
  });
});

describe("courier arrival at the store is stored", () => {
  beforeAll(() => vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/pediu_test"));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => fake.reset());
  afterEach(() => vi.restoreAllMocks());

  it("moves the assignment to arrived and records the arrival event with its time", async () => {
    fake.set(deliveryAssignments, [assignment(101, "assigned")]);

    const result = await db.markCourierArrival(101, 30);

    expect(result).toMatchObject({ status: "arrived", changed: true });
    expect(result.arrivedAt).toBeInstanceOf(Date);
    expect(fake.rows(deliveryAssignments)[0]).toMatchObject({ status: "arrived" });
    expect(fake.rows(deliveryEvents)).toEqual([
      expect.objectContaining({
        orderId: 101,
        eventType: COURIER_AT_STORE_EVENT,
        createdAt: result.arrivedAt,
      }),
    ]);
  });

  it("answers a repeated tap with the stored arrival instead of an error", async () => {
    const arrivedAt = new Date("2026-11-30T18:12:00.000Z");
    fake.set(deliveryAssignments, [assignment(101, "arrived")]);
    fake.set(deliveryEvents, [{ orderId: 101, eventType: COURIER_AT_STORE_EVENT, createdAt: arrivedAt }]);

    const result = await db.markCourierArrival(101, 30);

    expect(result).toEqual({ status: "arrived", arrivedAt, changed: false });
    expect(fake.writes).toEqual([]);
  });

  it("refuses the arrival for a ride that is not the courier's or is already delivered", async () => {
    await expect(db.markCourierArrival(101, 30)).rejects.toThrow("Esta corrida não está mais com você.");
    fake.set(deliveryAssignments, [assignment(101, "delivered")]);
    await expect(db.markCourierArrival(101, 30)).rejects.toThrow("Esta entrega já foi concluída.");
    expect(fake.writes).toEqual([]);
  });

  it("says when the pickup moved the order, so the customer is told once (QA R3-61)", async () => {
    fake.set(deliveryAssignments, [assignment(101, "arrived")]);
    fake.set(orders, [order(101, "Pronto")]);

    await expect(db.markCourierPickup(101, 30)).resolves.toEqual({ status: "A caminho", dispatched: true });
  });

  it("treats a repeated pickup as done instead of failing", async () => {
    fake.set(deliveryAssignments, [assignment(101, "in_transit")]);
    fake.set(orders, [order(101, "A caminho")]);

    await expect(db.markCourierPickup(101, 30)).resolves.toEqual({ status: "A caminho", dispatched: false });
    expect(fake.writes).toEqual([]);
  });

  it("tells the store once, and the store list then shows the courier at the store", async () => {
    fake.set(deliveryAssignments, [assignment(101, "assigned")]);
    fake.set(users, [{ id: 20, name: "Cliente Teste" }]);
    vi.spyOn(db, "getOrderForUser").mockResolvedValue(order(101, "Pronto"));
    vi.spyOn(db, "getStoreById").mockResolvedValue({ id: 7, ownerId: 10 } as any);
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue({ id: 7, ownerId: 10 } as any);
    vi.spyOn(db, "listOrdersForStore").mockResolvedValue([order(101, "Pronto")]);
    const notify = vi.spyOn(push, "sendPushToUser").mockResolvedValue({ sent: 0 });
    const courierCaller = appRouter.createCaller({ user: courier } as any);

    const first = await courierCaller.pediu.experience.delivery.arrive({ orderId: 101 });
    const again = await courierCaller.pediu.experience.delivery.arrive({ orderId: 101 });

    expect(first.changed).toBe(true);
    expect(again).toMatchObject({ status: "arrived", changed: false, arrivedAt: first.arrivedAt });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(
      10,
      "Motoboy na loja",
      "Carlos Lima chegou para retirar o pedido #101.",
      expect.objectContaining({ orderId: 101, actionPath: "/seller/orders" }),
    );

    const [row] = await appRouter.createCaller({ user: merchant } as any).pediu.orders.storeMine();
    expect(row).toMatchObject({
      courierStage: "at_store",
      courierName: "Carlos Lima",
      courierArrivedAt: first.arrivedAt,
    });
  });
});
