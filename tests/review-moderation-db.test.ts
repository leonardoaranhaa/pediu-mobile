import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * In-memory stand-in for Drizzle (same idea as seller-orders-courier.test.ts):
 * reads return the rows stored for the table, updates are recorded, so the
 * admin decision runs through the real resolveReviewReport without Postgres.
 */
const fake = vi.hoisted(() => {
  type Row = Record<string, unknown>;
  const tables = new Map<unknown, Row[]>();
  const writes: { table: unknown; values: Row }[] = [];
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
      limit: () => chain,
      then(resolve: (rows: Row[]) => unknown, reject: (error: unknown) => unknown) {
        return Promise.resolve(rowsOf(table).map((row) => ({ ...row }))).then(resolve, reject);
      },
    };
    return chain;
  }
  const db: Record<string, unknown> = {
    select: () => read(),
    update: (table: unknown) => ({
      set: (values: Row) => ({
        where() {
          for (const row of rowsOf(table)) Object.assign(row, values);
          writes.push({ table, values });
          return Promise.resolve({ count: rowsOf(table).length });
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
    reset() {
      tables.clear();
      writes.length = 0;
    },
  };
});

vi.mock("drizzle-orm/postgres-js", () => ({ drizzle: () => fake.db }));
vi.mock("postgres", () => ({ default: () => ({ end: async () => undefined }) }));

import { orderReviews, reviewReports } from "../drizzle/schema";
import { resolveReviewReport } from "../server/review-moderation";

describe("admin decision on a reported review", () => {
  beforeAll(() => vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/pediu_test"));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => {
    fake.reset();
    // The report row as the join returns it (report + its review).
    fake.set(reviewReports, [
      { reviewId: 401, reason: "offensive", orderId: 101, authorId: 21, hiddenAt: null },
    ]);
    fake.set(orderReviews, [{ id: 401, orderId: 101, userId: 21, hiddenAt: null }]);
  });

  it("hides the review for everyone and closes its reports as removed", async () => {
    const result = await resolveReviewReport({ reportId: 9, decision: "remove", adminId: 1 });

    expect(result).toEqual({
      reviewId: 401,
      orderId: 101,
      authorId: 21,
      reason: "offensive",
      wasHidden: false,
      status: "removed",
    });
    const hide = fake.writes.find((write) => write.table === orderReviews);
    expect(hide?.values.hiddenAt).toBeInstanceOf(Date);
    const close = fake.writes.find((write) => write.table === reviewReports);
    expect(close?.values).toMatchObject({ status: "removed", resolvedBy: 1 });
    expect(close?.values.resolvedAt).toBeInstanceOf(Date);
  });

  it("keeps the review (or shows it again) and closes its reports as kept", async () => {
    fake.set(reviewReports, [
      { reviewId: 401, reason: "spam", orderId: 101, authorId: 21, hiddenAt: new Date() },
    ]);
    const result = await resolveReviewReport({ reportId: 9, decision: "keep", adminId: 1 });

    expect(result).toMatchObject({ status: "kept", wasHidden: true });
    expect(fake.writes.find((write) => write.table === orderReviews)?.values).toEqual({ hiddenAt: null });
    expect(fake.writes.find((write) => write.table === reviewReports)?.values).toMatchObject({
      status: "kept",
      resolvedBy: 1,
    });
  });

  it("changes nothing for a report that does not exist", async () => {
    fake.set(reviewReports, []);
    await expect(resolveReviewReport({ reportId: 404, decision: "remove", adminId: 1 })).resolves.toBeUndefined();
    expect(fake.writes).toEqual([]);
  });
});
