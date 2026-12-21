/**
 * Store credit ("fiado") policy.
 *
 * The store gives the credit and carries the risk; Pediu only keeps the
 * record. Purchases of one month are due on the account's due day of the
 * next month. Payments settle the oldest purchases first. While any purchase
 * is past its due date the account is overdue, and new purchases on credit
 * stop until it is paid.
 */

/** Brazil has had no daylight saving time since 2019: São Paulo is UTC-3. */
const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;

export const FIADO_DEFAULT_DUE_DAY = 10;
export const FIADO_MIN_DUE_DAY = 1;
export const FIADO_MAX_DUE_DAY = 28;
/** CDC art. 52 §1: a late fee in a consumer contract is at most 2%. */
export const FIADO_MAX_LATE_FEE_PERCENT = 2;
/** Suggested limit for a new account; it grows with cycles paid on time. */
export const FIADO_STARTING_LIMIT = 150;
export const FIADO_LIMIT_STEP = 150;
export const FIADO_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const FIADO_REMINDER_DAYS_BEFORE = 3;

export type FiadoLedgerType =
  | "credit"
  | "late_fee"
  | "payment"
  | "adjustment"
  | "reversal";

export type FiadoLedgerEntryInput = {
  id: number;
  type: string;
  amount: string | number;
  createdAt: Date;
  /** A reversal of a cancelled order cancels that order's own purchase. */
  orderId?: number | null;
};

/** A calendar date in São Paulo, as YYYY-MM-DD. */
export type LocalDate = string;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function localDate(at: Date): LocalDate {
  const shifted = new Date(at.getTime() - SAO_PAULO_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

export function clampDueDay(value: number | null | undefined) {
  const day = Math.trunc(Number(value));
  if (!Number.isFinite(day)) return FIADO_DEFAULT_DUE_DAY;
  return Math.min(FIADO_MAX_DUE_DAY, Math.max(FIADO_MIN_DUE_DAY, day));
}

export function clampLateFeePercent(value: number | string | null | undefined) {
  const percent = Number(value);
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.min(FIADO_MAX_LATE_FEE_PERCENT, Math.round(percent * 100) / 100);
}

/** The due date of a purchase made at `at`: the due day of the next month. */
export function dueDateForPurchase(at: Date, dueDay: number): LocalDate {
  const [year, month] = localDate(at).split("-").map(Number);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return `${nextYear}-${pad(nextMonth)}-${pad(clampDueDay(dueDay))}`;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: LocalDate, to: LocalDate) {
  const a = Date.UTC(
    Number(from.slice(0, 4)),
    Number(from.slice(5, 7)) - 1,
    Number(from.slice(8, 10)),
  );
  const b = Date.UTC(
    Number(to.slice(0, 4)),
    Number(to.slice(5, 7)) - 1,
    Number(to.slice(8, 10)),
  );
  return Math.round((b - a) / 86_400_000);
}

export function formatLocalDate(date: LocalDate) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

function cents(value: string | number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function increases(type: string) {
  return type === "credit" || type === "late_fee";
}

type OpenCharge = {
  entryId: number;
  orderId?: number | null;
  type: string;
  createdAt: Date;
  dueDate: LocalDate;
  originalCents: number;
  openCents: number;
  /** When the last cent of it was paid, if it was. */
  settledAt?: Date;
};

/**
 * Applies the ledger in order: purchases and late fees open charges,
 * payments, adjustments and reversals settle the oldest charges first.
 */
export function settleCharges(
  entries: FiadoLedgerEntryInput[],
  dueDay: number,
): OpenCharge[] {
  const ordered = [...entries].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id,
  );
  const charges: OpenCharge[] = [];
  for (const entry of ordered) {
    const amount = cents(entry.amount);
    if (amount <= 0) continue;
    if (increases(entry.type)) {
      charges.push({
        entryId: entry.id,
        orderId: entry.orderId,
        type: entry.type,
        createdAt: entry.createdAt,
        dueDate: dueDateForPurchase(entry.createdAt, dueDay),
        originalCents: amount,
        openCents: amount,
      });
      continue;
    }
    let left = amount;
    if (entry.type === "reversal" && entry.orderId) {
      const own = charges.find(
        (charge) => charge.orderId === entry.orderId && charge.openCents > 0,
      );
      if (own) {
        const used = Math.min(left, own.openCents);
        own.openCents -= used;
        left -= used;
        // A cancelled purchase is not a cycle paid on time or late.
        if (own.openCents === 0) own.type = "reversed";
      }
    }
    for (const charge of charges) {
      if (left <= 0) break;
      if (charge.openCents <= 0) continue;
      const used = Math.min(left, charge.openCents);
      charge.openCents -= used;
      left -= used;
      if (charge.openCents === 0) charge.settledAt = entry.createdAt;
    }
  }
  return charges;
}

export type FiadoAccountStatus = {
  balance: string;
  /** Next date with something due, if anything is open. */
  nextDueDate: LocalDate | null;
  /** What is due on nextDueDate (everything open with that date or earlier). */
  amountDue: string;
  overdue: boolean;
  /** The earliest due date that passed with money still open. */
  overdueSince: LocalDate | null;
  daysOverdue: number;
  /** Purchases (not late fees) still open past their due date. */
  overduePrincipal: string;
  /** Due dates whose purchases were all paid by the due date. */
  onTimeCycles: number;
};

export function fiadoAccountStatus(
  entries: FiadoLedgerEntryInput[],
  dueDay: number,
  now: Date = new Date(),
): FiadoAccountStatus {
  const today = localDate(now);
  const charges = settleCharges(entries, dueDay);
  const open = charges.filter((charge) => charge.openCents > 0);
  const balanceCents = open.reduce((sum, charge) => sum + charge.openCents, 0);
  const late = open.filter((charge) => charge.dueDate < today);
  const overdueSince = late.length
    ? late.map((charge) => charge.dueDate).sort()[0]
    : null;
  const nextDueDate = open.length
    ? open.map((charge) => charge.dueDate).sort()[0]
    : null;
  const amountDueCents = nextDueDate
    ? open
        .filter((charge) => charge.dueDate <= nextDueDate)
        .reduce((sum, charge) => sum + charge.openCents, 0)
    : 0;
  const overduePrincipalCents = late
    .filter((charge) => charge.type === "credit")
    .reduce((sum, charge) => sum + charge.openCents, 0);

  const cycles = new Map<LocalDate, boolean>();
  for (const charge of charges) {
    if (charge.type !== "credit") continue;
    if (charge.dueDate >= today) continue;
    const paidOnTime =
      charge.openCents === 0 &&
      charge.settledAt !== undefined &&
      localDate(charge.settledAt) <= charge.dueDate;
    cycles.set(charge.dueDate, (cycles.get(charge.dueDate) ?? true) && paidOnTime);
  }
  const onTimeCycles = [...cycles.values()].filter(Boolean).length;

  return {
    balance: (balanceCents / 100).toFixed(2),
    nextDueDate,
    amountDue: (amountDueCents / 100).toFixed(2),
    overdue: overdueSince !== null,
    overdueSince,
    daysOverdue: overdueSince ? daysBetween(overdueSince, today) : 0,
    overduePrincipal: (overduePrincipalCents / 100).toFixed(2),
    onTimeCycles,
  };
}

/** The limit the app suggests: R$ 150, plus R$ 150 for every two cycles paid on time. */
export function suggestedFiadoLimit(onTimeCycles: number) {
  const cycles = Math.max(0, Math.trunc(onTimeCycles));
  return FIADO_STARTING_LIMIT + FIADO_LIMIT_STEP * Math.floor(cycles / 2);
}

export function overdueMessage(status: Pick<FiadoAccountStatus, "overdueSince">) {
  return status.overdueSince
    ? `O fiado está pausado: a conta venceu em ${formatLocalDate(status.overdueSince)}. As compras fiadas voltam depois do pagamento.`
    : "O fiado está pausado até o pagamento da conta vencida.";
}

/** Late fee for one passed due date: a percentage of the purchases still open. */
export function lateFeeCents(overduePrincipal: string | number, percent: number) {
  const base = cents(overduePrincipal);
  const rate = clampLateFeePercent(percent);
  if (base <= 0 || rate <= 0) return 0;
  return Math.round((base * rate) / 100);
}

export type FiadoNoticeKind = "reminder_before" | "reminder_due" | "overdue";

/** Which reminder, if any, the customer gets today. */
export function fiadoNoticeFor(
  status: Pick<FiadoAccountStatus, "nextDueDate" | "overdue" | "overdueSince">,
  now: Date = new Date(),
): { kind: FiadoNoticeKind; dueDate: LocalDate } | null {
  if (status.overdue && status.overdueSince) {
    return { kind: "overdue", dueDate: status.overdueSince };
  }
  if (!status.nextDueDate) return null;
  const days = daysBetween(localDate(now), status.nextDueDate);
  if (days === 0) return { kind: "reminder_due", dueDate: status.nextDueDate };
  if (days === FIADO_REMINDER_DAYS_BEFORE)
    return { kind: "reminder_before", dueDate: status.nextDueDate };
  return null;
}

const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function createFiadoInviteCode(random: (max: number) => number) {
  let code = "";
  for (let index = 0; index < 6; index += 1) {
    code += INVITE_ALPHABET[random(INVITE_ALPHABET.length)];
  }
  return code;
}

export function normalizeInviteCode(input: string) {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function fiadoRulesText(input: {
  storeName: string;
  creditLimit: string | number;
  dueDay: number;
  lateFeePercent: number;
}) {
  const limit = Number(input.creditLimit).toFixed(2).replace(".", ",");
  const fee = clampLateFeePercent(input.lateFeePercent);
  return [
    `O fiado é um crédito da loja ${input.storeName}. O Pediu só registra as compras e os pagamentos.`,
    `Seu limite é de R$ ${limit}.`,
    `As compras de um mês vencem no dia ${clampDueDay(input.dueDay)} do mês seguinte.`,
    "Você recebe um lembrete 3 dias antes e no dia do vencimento.",
    "Se a conta vencer sem pagamento, as compras fiadas ficam pausadas até você pagar.",
    fee > 0
      ? `Depois do vencimento, a loja cobra uma multa única de ${String(fee).replace(".", ",")}% sobre o valor em atraso. Não há juros.`
      : "Não há multa nem juros.",
    "Você pode pagar por PIX no app ou direto na loja.",
    "Seu fiado só aparece para esta loja e para você.",
  ];
}
