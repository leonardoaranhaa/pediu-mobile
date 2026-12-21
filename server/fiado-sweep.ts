import * as db from "./db";
import {
  fiadoAccountStatus,
  fiadoNoticeFor,
  formatLocalDate,
} from "./domain/fiado-policy";
import { cancelMercadoPagoPayment } from "./payments";
import { sendPushToUser } from "./push";

/** Reminders go out between 9h and 20h in São Paulo, once an hour at most. */
const SWEEP_EVERY_MS = 60 * 60 * 1000;
const FIRST_HOUR = 9;
const LAST_HOUR = 20;

let lastRunAt = 0;
let running = false;

function saoPauloHour(now: Date) {
  return (now.getUTCHours() + 24 - 3) % 24;
}

function money(value: string | number) {
  return `R$ ${Number(value).toFixed(2).replace(".", ",")}`;
}

/**
 * Sends each linked customer at most one reminder per due date and kind,
 * charges the store's late fee once per passed due date, and tells the store
 * once when an account becomes overdue. Nothing is ever posted where other
 * people can read it (CDC art. 42).
 */
export async function sweepFiadoNotices(now = new Date()) {
  const accounts = await db.listFiadoAccountsForNotices();
  if (!accounts.length) return { sent: 0, fees: 0 };
  const ledger = await db.listFiadoLedgerByCustomer(
    accounts.map((row) => row.customer.id),
  );
  const fees = new Map<number, number>();
  let sent = 0;
  let charged = 0;
  for (const { customer, storeName, ownerId } of accounts) {
    if (!customer.userId) continue;
    const status = fiadoAccountStatus(
      ledger.get(customer.id) ?? [],
      customer.dueDay,
      now,
    );
    const notice = fiadoNoticeFor(status, now);
    if (!notice) continue;
    if (notice.kind === "overdue") {
      if (!fees.has(customer.storeId)) {
        fees.set(customer.storeId, await db.getFiadoLateFeePercent(customer.storeId));
      }
      const percent = fees.get(customer.storeId) ?? 0;
      if (percent > 0) {
        const fee = await db.applyFiadoLateFee(customer.id, notice.dueDate, percent, now);
        if (fee) charged += 1;
      }
    }
    if (!(await db.claimFiadoNotice(customer.id, notice.dueDate, notice.kind))) continue;
    const date = formatLocalDate(notice.dueDate);
    if (notice.kind === "reminder_before") {
      await sendPushToUser(
        customer.userId,
        "Seu fiado vence em 3 dias",
        `A conta na ${storeName} de ${money(status.amountDue)} vence em ${date}. Você pode pagar por PIX no app.`,
        { type: "fiado", actionPath: "/account/fiado" },
      );
    } else if (notice.kind === "reminder_due") {
      await sendPushToUser(
        customer.userId,
        "Seu fiado vence hoje",
        `A conta na ${storeName} de ${money(status.amountDue)} vence hoje. Você pode pagar por PIX no app.`,
        { type: "fiado", actionPath: "/account/fiado" },
      );
    } else {
      await sendPushToUser(
        customer.userId,
        "Sua conta do fiado venceu",
        `A conta na ${storeName} venceu em ${date}. As compras fiadas ficam pausadas até o pagamento.`,
        { type: "fiado", actionPath: "/account/fiado" },
      );
      await sendPushToUser(
        ownerId,
        "Uma conta do fiado venceu",
        `A conta de ${customer.name} venceu em ${date}. O app já pausou novas compras fiadas dela.`,
        { type: "fiado" },
      );
    }
    sent += 1;
  }
  return { sent, fees: charged };
}

export async function sweepExpiredFiadoPayments(now = new Date()) {
  const expired = await db.listExpiredFiadoPayments(now);
  for (const payment of expired) {
    try {
      if (payment.providerTransactionId) {
        await cancelMercadoPagoPayment(payment.providerTransactionId);
      }
      await db.applyFiadoPaymentStatus({ paymentId: payment.id, status: "cancelled" });
    } catch (error) {
      console.warn("[PIX] Failed to expire a fiado charge", payment.id, error);
    }
  }
  return expired.length;
}

/** Called every minute by the order sweeper; does the work at most hourly. */
export async function runFiadoSweep(now = new Date()) {
  if (!process.env.DATABASE_URL?.trim()) return;
  if (running) return;
  running = true;
  try {
    await sweepExpiredFiadoPayments(now);
    const hour = saoPauloHour(now);
    if (hour < FIRST_HOUR || hour > LAST_HOUR) return;
    if (now.getTime() - lastRunAt < SWEEP_EVERY_MS) return;
    lastRunAt = now.getTime();
    await sweepFiadoNotices(now);
  } catch (error) {
    console.warn("[Fiado] Sweep failed", error);
  } finally {
    running = false;
  }
}

