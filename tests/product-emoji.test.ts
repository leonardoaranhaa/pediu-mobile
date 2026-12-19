import { describe, expect, it } from "vitest";
import { defaultProductCategory, productEmoji } from "../lib/catalog-copy";

describe("catalog polish (QA R3-14)", () => {
  it("shows the cake only for sweets", () => {
    expect(productEmoji("Doces")).toBe("🍰");
    expect(productEmoji("sobremesas")).toBe("🍰");
    expect(productEmoji("Lanches")).toBe("🍔");
    expect(productEmoji("Porções")).toBe("🍽️");
    expect(productEmoji("Pizza")).toBe("🍕");
    expect(productEmoji("Açaí")).toBe("🍧");
    expect(productEmoji("Mercearia", "market")).toBe("🛒");
    expect(productEmoji(null)).toBe("🍽️");
  });

  it("starts a new product with the store's usual category", () => {
    expect(defaultProductCategory([])).toBe("");
    expect(defaultProductCategory(undefined)).toBe("");
    expect(
      defaultProductCategory([
        { category: "Lanches" },
        { category: "Porções" },
        { category: "lanches" },
        { category: "Doces" },
      ]),
    ).toBe("Lanches");
  });
});
