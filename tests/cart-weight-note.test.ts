import { describe, expect, it } from "vitest";
import { cartQuantityLabel, weightStepNote } from "../lib/cart";
import { cartAddedMessage } from "../lib/cart-feedback";

describe("product quantity by weight (QA R4-24, R3-35)", () => {
  it("shows the unit next to the quantity", () => {
    expect(cartQuantityLabel({ quantity: 2, saleUnit: "kg" })).toBe("2 kg");
    expect(cartQuantityLabel({ quantity: 2, saleUnit: "unit" })).toBe("2");
  });
  it("explains the step only for weight or volume", () => {
    expect(weightStepNote("kg")).toMatch(/^Vendido por kg, de 1 em 1 kg\./);
    expect(weightStepNote("unit")).toBeNull();
    expect(weightStepNote("pack")).toBeNull();
  });
});

describe("added-to-bag notice by weight (QA R5-04)", () => {
  it("says the kilos, not '2 ×'", () => {
    expect(cartAddedMessage(2, "Banana prata", "kg")).toBe("2 kg de Banana prata foram para a sacola.");
    expect(cartAddedMessage(1, "Banana prata", "kg")).toBe("1 kg de Banana prata foi para a sacola.");
    // Already in the bag: the amounts are summed, so say the new total (QA R6-01).
    expect(cartAddedMessage(1, "Banana prata", "kg", 2)).toBe("Banana prata: agora 3 kg na sacola.");
    expect(cartAddedMessage(2, "X-Burguer", null, 1)).toBe("2 × X-Burguer foram para a sacola.");
    expect(cartAddedMessage(2, "X-Burguer")).toBe("2 × X-Burguer foram para a sacola.");
  });
});
