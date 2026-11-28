import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import { sdk } from "../server/_core/sdk";

/**
 * Coupon limits against a real Postgres and the running API:
 * - two customers race for a coupon that allows one use: exactly one wins;
 * - a customer cannot use a once-per-customer coupon twice;
 * - a personal coupon (loyalty reward) works only for its owner and is never listed;
 * - cancelling the winning order gives the use back.
 */

const apiBaseUrl = (
  process.env.API_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? "3000"}`
).replace(/\/$/, "");
const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

if (!databaseUrl) throw new Error("DATABASE_URL is required for the coupon smoke.");
if (!process.env.JWT_SECRET?.trim()) throw new Error("JWT_SECRET is required for the coupon smoke.");

type Reply<T> = { status: number; data?: T; message?: string };

async function call<T>(
  path: string,
  input: unknown,
  token: string | null,
  method: "GET" | "POST" = "POST",
): Promise<Reply<T>> {
  const url =
    method === "GET"
      ? `${apiBaseUrl}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`
      : `${apiBaseUrl}/api/trpc/${path}`;
  const response = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:8081",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(method === "POST" ? { body: JSON.stringify({ json: input }) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({}));
  return {
    status: response.status,
    data: body?.result?.data?.json,
    message: body?.error?.json?.message,
  };
}

function insertId(result: any): number {
  const id = Number(result.insertId);
  assert.ok(Number.isInteger(id) && id > 0, "fixture insert did not return an id");
  return id;
}

async function main() {
  const { createConnection } = await import("./pg-client");
  const connection = await createConnection(databaseUrl);
  const runId = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const tag = runId.toUpperCase();
  const codes = { limited: `LIMIT1${tag}`, once: `ONCE${tag}`, personal: `MINE${tag}` };
  const userIds: number[] = [];
  let storeId: number | undefined;
  let productId: number | undefined;

  const user = async (label: string, role: "user" | "merchant") => {
    const openId = `ci-coupon-${label}-${runId}`;
    const [result] = await connection.execute(
      "INSERT INTO users (openId, name, email, loginMethod, role) VALUES (?, ?, ?, ?, ?)",
      [openId, `Cupom ${label}`, `${openId}@example.test`, "e2e", role],
    );
    const id = insertId(result);
    userIds.push(id);
    const token = await sdk.createSessionToken(openId, { name: `Cupom ${label}`, expiresInMs: 15 * 60_000 });
    return { id, token };
  };

  try {
    const ana = await user("ana", "user");
    const bruno = await user("bruno", "user");
    const merchant = await user("loja", "merchant");

    const [storeResult] = await connection.execute(
      "INSERT INTO pediu_stores (ownerId, name, phone, address, pixKey, deliveryFee, deliveryEnabled, pickupEnabled, deliveryRadiusKm, latitude, longitude, isOpen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [merchant.id, `Loja Cupom ${runId}`, "11999990000", "Rua Cupom, 10", `pix-${runId}`, "0.00", 0, 1, "5.00", "-23.5616847", "-46.6561393", 1],
    );
    storeId = insertId(storeResult);
    const [productResult] = await connection.execute(
      "INSERT INTO pediu_products (storeId, name, category, description, price, available) VALUES (?, ?, ?, ?, ?, ?)",
      [storeId, `Produto Cupom ${runId}`, "Lanches", "Fixture do smoke de cupons", "40.00", 1],
    );
    productId = insertId(productResult);

    await connection.execute(
      "INSERT INTO pediu_coupons (code, type, value, minSubtotal, active, usageLimit, perUserLimit) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [codes.limited, "fixed", "10.00", "0.00", 1, 1, 1],
    );
    await connection.execute(
      "INSERT INTO pediu_coupons (code, type, value, minSubtotal, active, perUserLimit) VALUES (?, ?, ?, ?, ?, ?)",
      [codes.once, "percentage", "10.00", "0.00", 1, 1],
    );
    await connection.execute(
      "INSERT INTO pediu_coupons (code, type, value, minSubtotal, active, usageLimit, ownerUserId, isPublic) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [codes.personal, "fixed", "5.00", "0.00", 1, 1, ana.id, 0],
    );

    const items = [{ productId, quantity: 1 }];
    const order = async (who: { token: string }, couponCode: string) => {
      const quote = await call<{ total: string }>(
        "pediu.checkout.quote",
        { storeId, fulfillmentMode: "pickup", couponCode, items },
        who.token,
        "GET",
      );
      if (quote.status !== 200) return { status: quote.status, message: quote.message } as Reply<{ orderId: number }>;
      return call<{ orderId: number }>(
        "pediu.orders.create",
        {
          idempotencyKey: `ci-coupon-${crypto.randomUUID()}`,
          storeId,
          total: quote.data?.total,
          paymentMethod: "cash",
          fulfillmentMode: "pickup",
          couponCode,
          items: items.map((item) => ({ ...item, unitPrice: "40.00" })),
        },
        who.token,
      );
    };

    const listed = await call<{ code: string }[]>("pediu.coupons.available", undefined, null, "GET");
    const publicCodes = (listed.data ?? []).map((item) => item.code);
    assert.ok(publicCodes.includes(codes.limited) && publicCodes.includes(codes.once), "public coupons must be listed");
    assert.ok(!publicCodes.includes(codes.personal), "a personal coupon must never be listed");

    const race = await Promise.all([order(ana, codes.limited), order(bruno, codes.limited)]);
    const winners = race.filter((reply) => reply.status === 200);
    const losers = race.filter((reply) => reply.status !== 200);
    assert.equal(winners.length, 1, `exactly one order may take a one-use coupon, got ${race.map((r) => r.status).join("/")}`);
    assert.ok(losers[0].status === 409 || losers[0].status === 400, `the other order must be refused, got ${losers[0].status}`);
    assert.match(losers[0].message ?? "", /limite/i);
    const winnerIndex = race.indexOf(winners[0]);
    const winner = winnerIndex === 0 ? ana : bruno;
    const loser = winnerIndex === 0 ? bruno : ana;

    const firstOnce = await order(ana, codes.once);
    assert.equal(firstOnce.status, 200, `first use of a once-per-customer coupon must pass: ${firstOnce.message}`);
    const secondOnce = await order(ana, codes.once);
    assert.equal(secondOnce.status, 400, "a second use by the same customer must be refused");
    assert.match(secondOnce.message ?? "", /já usou/i);
    const brunoOnce = await order(bruno, codes.once);
    assert.equal(brunoOnce.status, 200, "another customer can still use it");

    const notMine = await order(bruno, codes.personal);
    assert.equal(notMine.status, 400, "a personal coupon must be refused for anyone else");
    assert.match(notMine.message ?? "", /outra conta/i);

    const anaList = await call<{ code: string }[]>("pediu.coupons.available", undefined, ana.token, "GET");
    assert.ok(!(anaList.data ?? []).some((item) => item.code === codes.once), "a used-up coupon must leave the customer's list");

    const cancel = await call(
      "pediu.orders.status",
      { orderId: winners[0].data?.orderId, status: "Cancelado" },
      winner.token,
    );
    assert.equal(cancel.status, 200, `the winner must be able to cancel: ${cancel.message}`);
    const retry = await order(loser, codes.limited);
    assert.equal(retry.status, 200, `cancelling must give the use back: ${retry.message}`);

    const [rows] = await connection.query(
      "SELECT code, usedCount FROM pediu_coupons WHERE code IN (?, ?, ?) ORDER BY code",
      [codes.limited, codes.once, codes.personal],
    );
    const used = Object.fromEntries((rows as { code: string; usedCount: number }[]).map((row) => [row.code, Number(row.usedCount)]));
    assert.deepEqual(used, { [codes.limited]: 1, [codes.once]: 2, [codes.personal]: 0 });

    console.log(
      "Go-Live coupon smoke passed: one-use race had one winner, per-customer and personal limits held, the public list hid the personal coupon, and cancelling gave the use back.",
    );
  } finally {
    try {
      if (storeId) {
        const orderFilter = "SELECT id FROM pediu_orders WHERE storeId = ?";
        for (const table of ["pediu_order_items", "pediu_delivery_events", "pediu_commission_entries", "pediu_financial_ledger", "pediu_coupon_redemptions"]) {
          await connection.execute(`DELETE FROM ${table} WHERE orderId IN (${orderFilter})`, [storeId]);
        }
        await connection.execute(
          `DELETE FROM pediu_payment_transactions WHERE paymentId IN (SELECT id FROM pediu_payments WHERE orderId IN (${orderFilter}))`,
          [storeId],
        );
        await connection.execute(`DELETE FROM pediu_payments WHERE orderId IN (${orderFilter})`, [storeId]);
        await connection.execute("DELETE FROM pediu_orders WHERE storeId = ?", [storeId]);
      }
      await connection.execute("DELETE FROM pediu_coupons WHERE code IN (?, ?, ?)", [codes.limited, codes.once, codes.personal]);
      if (productId) await connection.execute("DELETE FROM pediu_products WHERE id = ?", [productId]);
      if (storeId) await connection.execute("DELETE FROM pediu_stores WHERE id = ?", [storeId]);
      if (userIds.length) {
        await connection.query(`DELETE FROM users WHERE id IN (${userIds.map(() => "?").join(",")})`, userIds);
      }
    } catch (cleanupError) {
      console.error(
        `Coupon fixture cleanup failed: ${cleanupError instanceof Error ? cleanupError.message : "unknown error"}`,
      );
    }
    await connection.end();
  }
}

void main()
  .catch((error) => {
    console.error(`Go-Live coupon smoke failed: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    const { finishDatabaseScript } = await import("./finish-database-script");
    await finishDatabaseScript();
  });
