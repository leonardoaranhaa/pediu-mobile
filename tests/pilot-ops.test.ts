import { describe, expect, it } from "vitest";
import {
  countdownLabel,
  courierEarning,
  deliveryCodesMatch,
  formatMoney,
  ignoreEmptyPriceBand,
  parseOptionalPrice,
  resolveStoreAvailability,
  saleSplit,
} from "../shared/pilot-ops";

describe("pilot operations", () => {
  it("ignores an empty price field and a 0–0 band", () => {
    expect(parseOptionalPrice("")).toBeUndefined();
    expect(parseOptionalPrice("  ")).toBeUndefined();
    expect(parseOptionalPrice("12,5")).toBe(12.5);
    expect(ignoreEmptyPriceBand(0, 0)).toEqual({
      minPrice: undefined,
      maxPrice: undefined,
    });
    expect(ignoreEmptyPriceBand(10, 40)).toEqual({ minPrice: 10, maxPrice: 40 });
  });

  it("keeps a closed store visible with the next opening time", () => {
    const hours = JSON.stringify({
      "0": { open: "11:00", close: "23:00", closed: true },
      "1": { open: "11:00", close: "23:00", closed: false },
    });
    const sunday = resolveStoreAvailability({
      isOpen: 1,
      openingHours: hours,
      now: new Date("2026-10-18T15:00:00"),
    });
    expect(sunday.open).toBe(false);
    expect(sunday.nextOpenLabel).toBe("Abre amanhã às 11:00");
    expect(
      resolveStoreAvailability({
        isOpen: 1,
        openingHours: hours,
        now: new Date("2026-10-19T12:00:00"),
      }).open,
    ).toBe(true);
  });

  it("pays the courier the delivery fee plus tip, not the order total", () => {
    expect(courierEarning("6.50", "2.00")).toBe(8.5);
    expect(courierEarning(null, undefined)).toBe(0);
  });

  it("accepts a delivery only when the customer code matches", () => {
    expect(deliveryCodesMatch(null, "")).toBe(true);
    expect(deliveryCodesMatch("1234", "1234")).toBe(true);
    expect(deliveryCodesMatch("1234", "0000")).toBe(false);
  });

  it("counts down an offer that is about to expire", () => {
    const now = new Date("2026-10-18T12:00:00");
    expect(countdownLabel(new Date("2026-10-18T12:01:05"), now)).toBe("1:05");
    expect(countdownLabel(new Date("2026-10-18T11:59:00"), now)).toBe("0:00");
  });

  it("keeps the delivery fee and tip out of the store's part of a sale (QA R3-08)", () => {
    expect(saleSplit({ total: "16.00", deliveryFee: "3.00", tipAmount: "0.00" })).toEqual({
      total: 16,
      store: 13,
      deliveryFee: 3,
      tip: 0,
      delivery: 3,
    });
    expect(saleSplit({ total: "20.00", deliveryFee: "3.00", tipAmount: "2.00" }).store).toBe(15);
    // Counter sale: no order, so no fee or tip.
    expect(saleSplit({ total: "12.50", deliveryFee: null, tipAmount: null })).toMatchObject({ store: 12.5, delivery: 0 });
    // Never below zero, even with odd data.
    expect(saleSplit({ total: "2.00", deliveryFee: "3.00" })).toMatchObject({ store: 0, delivery: 2 });
  });
});

describe("money on screen (R3-05)", () => {
  it("keeps R$ and the amount together with a non-breaking space", () => {
    expect(formatMoney(5)).toBe("R$\u00a05,00");
    expect(formatMoney("12.5")).not.toContain("R$ ");
  });
});
