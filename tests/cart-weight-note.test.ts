import { describe, expect, it } from "vitest";
import { cartQuantityLabel, weightStepNote } from "../lib/cart";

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
