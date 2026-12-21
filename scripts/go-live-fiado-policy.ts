import assert from "node:assert/strict";
import crypto from "node:crypto";

/**
 * Store credit policy smoke against a real API and Postgres:
 * invite and acceptance, a purchase in the app, payment by PIX with the
 * webhook, then an overdue account with its late fee and notices.
 */

const apiBaseUrl = (
  process.env.API_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? "3000"}`
).replace(/\/$/, "");
const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const webhookSecret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim() ?? "";
if (!databaseUrl) throw new Error("DATABASE_URL is required for the fiado policy smoke.");
if (!process.env.JWT_SECRET?.trim())
  throw new Error("JWT_SECRET is required for the fiado policy smoke.");
if (!webhookSecret)
  throw new Error("MERCADO_PAGO_WEBHOOK_SECRET is required for the fiado policy smoke.");

async function callTrpc<T>(
  path: string,
  input: unknown,
  token: string,
  method: "POST" | "GET" = "POST",
): Promise<T> {
  const url =
    method === "GET"
      ? `${apiBaseUrl}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`
      : `${apiBaseUrl}/api/trpc/${path}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
    },
    ...(method === "POST" ? { body: JSON.stringify({ json: input }) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body?.error)
    throw new Error(
      `${path}: HTTP ${response.status} ${body?.error?.json?.message ?? body?.error?.message ?? "unknown"}`,
    );
  return (body?.result?.data?.json ?? body?.result?.data) as T;
}

function insertId(result: any): number {
  const id = Number(result.insertId);
  assert.ok(Number.isInteger(id) && id > 0, "fixture insert did not return an id");
  return id;
}

async function main() {
  const { createConnection } = await import("./pg-client");
  const connection = await createConnection(databaseUrl);
  const runId = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const customerOpenId = `ci-fiado-policy-customer-${runId}`;
  const merchantOpenId = `ci-fiado-policy-merchant-${runId}`;
  let customerUserId: number | undefined;
  let merchantUserId: number | undefined;
  let storeId: number | undefined;
  let productId: number | undefined;
  let accountId: number | undefined;
  let orderId: number | undefined;
  try {
    const [customerResult] = await connection.execute(
      "INSERT INTO users (openId, name, email, loginMethod, role) VALUES (?, ?, ?, ?, ?)",
      [customerOpenId, "Cliente Política Fiado", `${customerOpenId}@example.test`, "e2e", "user"],
    );
    customerUserId = insertId(customerResult);
    const [merchantResult] = await connection.execute(
      "INSERT INTO users (openId, name, email, loginMethod, role) VALUES (?, ?, ?, ?, ?)",
      [merchantOpenId, "Lojista Política Fiado", `${merchantOpenId}@example.test`, "e2e", "merchant"],
    );
    merchantUserId = insertId(merchantResult);
    const [storeResult] = await connection.execute(
      "INSERT INTO pediu_stores (ownerId, name, phone, address, pixKey, deliveryFee, deliveryEnabled, pickupEnabled, deliveryRadiusKm, latitude, longitude, isOpen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [merchantUserId, `Loja Política ${runId}`, "11999990000", "Rua do Fiado, 20", `pix-politica-${runId}`, "0.00", 1, 1, "5.00", "-23.5505200", "-46.6333080", 1],
    );
    storeId = insertId(storeResult);
    const [productResult] = await connection.execute(
      "INSERT INTO pediu_products (storeId, name, category, description, price, available) VALUES (?, ?, ?, ?, ?, ?)",
      [storeId, `Produto Política ${runId}`, "Lanches", "Fixture da política de fiado", "20.00", 1],
    );
    productId = insertId(productResult);

    const { sdk } = await import("../server/_core/sdk");
    const customerToken = await sdk.createSessionToken(customerOpenId, {
      name: "Cliente Política Fiado",
      expiresInMs: 15 * 60_000,
    });
    const merchantToken = await sdk.createSessionToken(merchantOpenId, {
      name: "Lojista Política Fiado",
      expiresInMs: 15 * 60_000,
    });

    // 1. The store registers the customer and sends an invite code.
    accountId = await callTrpc<number>(
      "pediu.clients.create",
      { name: "Cliente Política Fiado", creditLimit: "100.00" },
      merchantToken,
    );
    const invite = await callTrpc<{ code: string }>(
      "pediu.clients.invite",
      { customerId: accountId },
      merchantToken,
    );
    assert.match(invite.code, /^[A-HJ-NP-Z2-9]{6}$/);

    // 2. Before accepting, checkout does not offer credit at this store.
    const order = {
      storeId,
      total: "20.00",
      paymentMethod: "fiado" as const,
      fulfillmentMode: "pickup" as const,
      items: [{ productId, quantity: 1, unitPrice: "20.00" }],
    };
    await assert.rejects(
      callTrpc("pediu.orders.create", { ...order, idempotencyKey: `ci-politica-a-${runId}` }, customerToken),
      /Cliente não habilitado para fiado|Aceite o fiado/,
    );

    // 3. The customer reads the rules and accepts.
    const preview = await callTrpc<{ rules: string[] }>(
      "pediu.fiado.previewInvite",
      { code: invite.code.toLowerCase() },
      customerToken,
      "GET",
    );
    assert.ok(preview.rules.some((line) => line.includes("R$ 100,00")));
    await callTrpc("pediu.fiado.acceptInvite", { code: invite.code, acceptedRules: true }, customerToken);
    await assert.rejects(
      callTrpc("pediu.fiado.acceptInvite", { code: invite.code, acceptedRules: true }, customerToken),
      /não vale mais/,
    );

    // 4. A purchase in the app goes to the account.
    const created = await callTrpc<{ orderId: number }>(
      "pediu.orders.create",
      { ...order, idempotencyKey: `ci-politica-b-${runId}` },
      customerToken,
    );
    orderId = created.orderId;
    const accounts = await callTrpc<Array<{ accountId: number; balance: string }>>(
      "pediu.fiado.mine",
      undefined,
      customerToken,
      "GET",
    );
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0].balance, "20.00");

    // 5. The customer pays 15,00 by PIX; the webhook takes it off the account.
    const pix = await callTrpc<{ paymentId: number; qrCode: string }>(
      "pediu.fiado.pay",
      { accountId, amount: "15.00" },
      customerToken,
    );
    assert.ok(pix.qrCode);
    const [paymentRows] = await connection.execute(
      "SELECT providerTransactionId FROM pediu_fiado_payments WHERE id = ?",
      [pix.paymentId],
    );
    const providerTransactionId = (paymentRows as Array<{ providerTransactionId: string }>)[0]
      ?.providerTransactionId;
    assert.ok(providerTransactionId);
    const requestId = `ci-fiado-webhook-${runId}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(`id:${providerTransactionId.toLowerCase()};request-id:${requestId};ts:${timestamp};`, "utf8")
      .digest("hex");
    const webhook = await fetch(
      `${apiBaseUrl}/api/webhooks/payments?data.id=${providerTransactionId}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-request-id": requestId,
          "x-signature": `ts=${timestamp},v1=${signature}`,
        },
        body: JSON.stringify({ action: "payment.updated", type: "payment", data: { id: providerTransactionId } }),
      },
    );
    const webhookBody = await webhook.json().catch(() => ({}));
    assert.equal(webhook.status, 200, JSON.stringify(webhookBody));
    assert.equal(webhookBody.fiado, true);
    const status = await callTrpc<{ status: string }>(
      "pediu.fiado.paymentStatus",
      { paymentId: pix.paymentId },
      customerToken,
      "GET",
    );
    assert.equal(status.status, "paid");
    const [balanceRows] = await connection.execute(
      "SELECT balance FROM pediu_customers WHERE id = ?",
      [accountId],
    );
    assert.equal((balanceRows as Array<{ balance: string }>)[0]?.balance, "5.00");
    const [receivableRows] = await connection.execute(
      "SELECT amount FROM pediu_financial_ledger WHERE referenceId = ?",
      [`fiado-payment:${pix.paymentId}:receivable`],
    );
    assert.equal((receivableRows as Array<{ amount: string }>)[0]?.amount, "15.00");

    // 6. An old purchase makes the account overdue: checkout pauses credit,
    //    the sweep charges the 2% late fee once and records the notice.
    await callTrpc("pediu.credit.setLateFee", { percent: 2 }, merchantToken);
    await connection.execute(
      "INSERT INTO pediu_ledger_entries (storeId, customerId, type, amount, balanceAfter, note, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [storeId, accountId, "credit", "50.00", "55.00", "Compra antiga", new Date(Date.now() - 75 * 86_400_000)],
    );
    await connection.execute("UPDATE pediu_customers SET balance = '55.00' WHERE id = ?", [accountId]);
    await assert.rejects(
      callTrpc("pediu.orders.create", { ...order, idempotencyKey: `ci-politica-c-${runId}` }, customerToken),
      /fiado está pausado/,
    );
    const { sweepFiadoNotices } = await import("../server/fiado-sweep");
    await sweepFiadoNotices();
    await sweepFiadoNotices();
    const [feeRows] = await connection.execute(
      "SELECT amount FROM pediu_ledger_entries WHERE customerId = ? AND type = 'late_fee'",
      [accountId],
    );
    // The PIX of 15,00 settled the oldest purchase first, so 35,00 of it is
    // overdue: 2% of that is 0,70.
    assert.deepEqual(feeRows, [{ amount: "0.70" }]);
    const [noticeRows] = await connection.execute(
      "SELECT kind FROM pediu_fiado_notices WHERE customerId = ? ORDER BY kind",
      [accountId],
    );
    assert.deepEqual(noticeRows, [{ kind: "late_fee" }, { kind: "overdue" }]);

    console.log(
      "Go-Live fiado policy smoke passed: invite and acceptance, purchase in the app, PIX payment by webhook, overdue pause, one late fee and one notice.",
    );
  } finally {
    if (accountId) {
      await connection.execute("DELETE FROM pediu_fiado_notices WHERE customerId = ?", [accountId]);
      await connection.execute("DELETE FROM pediu_ledger_entries WHERE customerId = ?", [accountId]);
    }
    if (storeId) {
      await connection.execute("DELETE FROM pediu_fiado_payments WHERE storeId = ?", [storeId]);
      await connection.execute("DELETE FROM pediu_financial_ledger WHERE storeId = ?", [storeId]);
      await connection.execute("DELETE FROM pediu_store_ops WHERE storeId = ?", [storeId]);
    }
    if (orderId) await connection.execute("DELETE FROM pediu_orders WHERE id = ?", [orderId]);
    if (accountId) await connection.execute("DELETE FROM pediu_customers WHERE id = ?", [accountId]);
    if (productId) await connection.execute("DELETE FROM pediu_products WHERE id = ?", [productId]);
    if (storeId) await connection.execute("DELETE FROM pediu_stores WHERE id = ?", [storeId]);
    const ids = [customerUserId, merchantUserId].filter((id): id is number => Boolean(id));
    if (ids.length)
      await connection.query(`DELETE FROM users WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
    await connection.end();
  }
}

void main()
  .catch((error) => {
    console.error(
      `Go-Live fiado policy failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    const { finishDatabaseScript } = await import("./finish-database-script");
    await finishDatabaseScript();
  });
