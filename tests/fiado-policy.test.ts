import { describe, expect, it } from "vitest";
import {
  clampDueDay,
  clampLateFeePercent,
  createFiadoInviteCode,
  dueDateForPurchase,
  fiadoAccountStatus,
  fiadoNoticeFor,
  fiadoRulesText,
  lateFeeCents,
  localDate,
  normalizeInviteCode,
  suggestedFiadoLimit,
} from "../server/domain/fiado-policy";

/** Noon in São Paulo on the given day. */
const sp = (day: string) => new Date(`${day}T15:00:00Z`);

describe("fiado policy", () => {
  it("reads dates in São Paulo time", () => {
    expect(localDate(new Date("2026-12-01T02:00:00Z"))).toBe("2026-11-30");
    expect(localDate(new Date("2026-12-01T03:00:00Z"))).toBe("2026-12-01");
  });

  it("makes a month's purchases due on the due day of the next month", () => {
    expect(dueDateForPurchase(sp("2026-12-05"), 10)).toBe("2027-01-10");
    expect(dueDateForPurchase(sp("2026-12-28"), 10)).toBe("2027-01-10");
    expect(dueDateForPurchase(sp("2026-11-30"), 31)).toBe("2026-12-28");
  });

  it("keeps the due day and late fee inside the policy", () => {
    expect(clampDueDay(0)).toBe(1);
    expect(clampDueDay(40)).toBe(28);
    expect(clampDueDay(undefined)).toBe(10);
    expect(clampLateFeePercent(5)).toBe(2);
    expect(clampLateFeePercent(-1)).toBe(0);
    expect(clampLateFeePercent("1.5")).toBe(1.5);
  });

  it("settles the oldest purchases first and finds what is overdue", () => {
    const entries = [
      { id: 1, type: "credit", amount: "40.00", createdAt: sp("2026-11-05") },
      { id: 2, type: "credit", amount: "60.00", createdAt: sp("2026-12-03") },
      { id: 3, type: "payment", amount: "30.00", createdAt: sp("2026-12-08") },
    ];
    const status = fiadoAccountStatus(entries, 10, sp("2026-12-15"));
    expect(status.balance).toBe("70.00");
    expect(status.overdue).toBe(true);
    expect(status.overdueSince).toBe("2026-12-10");
    expect(status.daysOverdue).toBe(5);
    expect(status.overduePrincipal).toBe("10.00");
    expect(status.nextDueDate).toBe("2026-12-10");
  });

  it("is not overdue on the due day itself", () => {
    const entries = [
      { id: 1, type: "credit", amount: "40.00", createdAt: sp("2026-11-05") },
    ];
    const status = fiadoAccountStatus(entries, 10, sp("2026-12-10"));
    expect(status.overdue).toBe(false);
    expect(status.amountDue).toBe("40.00");
  });

  it("counts cycles paid on time and grows the suggested limit", () => {
    const entries = [
      { id: 1, type: "credit", amount: "40.00", createdAt: sp("2026-09-05") },
      { id: 2, type: "payment", amount: "40.00", createdAt: sp("2026-10-09") },
      { id: 3, type: "credit", amount: "50.00", createdAt: sp("2026-10-12") },
      { id: 4, type: "payment", amount: "50.00", createdAt: sp("2026-11-10") },
      { id: 5, type: "credit", amount: "20.00", createdAt: sp("2026-11-12") },
      { id: 6, type: "payment", amount: "20.00", createdAt: sp("2026-12-20") },
    ];
    const status = fiadoAccountStatus(entries, 10, sp("2026-12-21"));
    expect(status.onTimeCycles).toBe(2);
    expect(status.balance).toBe("0.00");
    expect(suggestedFiadoLimit(0)).toBe(150);
    expect(suggestedFiadoLimit(1)).toBe(150);
    expect(suggestedFiadoLimit(2)).toBe(300);
  });

  it("treats a reversal of a cancelled order as settling the purchase", () => {
    const entries = [
      { id: 1, type: "credit", amount: "35.00", createdAt: sp("2026-11-05") },
      { id: 2, type: "reversal", amount: "35.00", createdAt: sp("2026-11-05") },
    ];
    const status = fiadoAccountStatus(entries, 10, sp("2026-12-20"));
    expect(status.overdue).toBe(false);
    expect(status.balance).toBe("0.00");
  });

  it("a reversal cancels its own order, not the oldest purchase", () => {
    const entries = [
      { id: 1, type: "credit", amount: "10.00", createdAt: sp("2026-09-05") },
      { id: 2, type: "credit", amount: "30.00", createdAt: sp("2026-12-05"), orderId: 77 },
      { id: 3, type: "reversal", amount: "30.00", createdAt: sp("2026-12-05"), orderId: 77 },
    ];
    const status = fiadoAccountStatus(entries, 10, sp("2026-12-20"));
    expect(status.balance).toBe("10.00");
    expect(status.overdue).toBe(true);
    expect(status.overdueSince).toBe("2026-10-10");
  });

  it("charges the late fee only on purchases and never above 2%", () => {
    expect(lateFeeCents("100.00", 2)).toBe(200);
    expect(lateFeeCents("100.00", 10)).toBe(200);
    expect(lateFeeCents("100.00", 0)).toBe(0);
  });

  it("sends one reminder 3 days before, one on the day, then the overdue notice", () => {
    const open = { nextDueDate: "2027-01-10", overdue: false, overdueSince: null };
    expect(fiadoNoticeFor(open, sp("2027-01-07"))).toEqual({
      kind: "reminder_before",
      dueDate: "2027-01-10",
    });
    expect(fiadoNoticeFor(open, sp("2027-01-10"))?.kind).toBe("reminder_due");
    expect(fiadoNoticeFor(open, sp("2027-01-08"))).toBeNull();
    expect(
      fiadoNoticeFor({ nextDueDate: "2027-01-10", overdue: true, overdueSince: "2027-01-10" }, sp("2027-01-12")),
    ).toEqual({ kind: "overdue", dueDate: "2027-01-10" });
  });

  it("makes invite codes that are easy to type", () => {
    let call = 0;
    const code = createFiadoInviteCode((max) => (call++ * 7) % max);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(normalizeInviteCode(" ab-c 12 ")).toBe("ABC12");
  });

  it("tells the customer the rules before they accept", () => {
    const text = fiadoRulesText({
      storeName: "Mercado Bom",
      creditLimit: "150.00",
      dueDay: 10,
      lateFeePercent: 2,
    }).join(" ");
    expect(text).toContain("R$ 150,00");
    expect(text).toContain("dia 10");
    expect(text).toContain("2%");
    expect(text).toContain("Não há juros");
  });
});
