import { describe, expect, it } from "vitest";
import { homeCategorySearch, matchesHomeCategory } from "../lib/home-stores";

describe("home categories (R2-02)", () => {
  it("asks the server for market stores when Mercado is chosen", () => {
    expect(homeCategorySearch("Mercado")).toEqual({ vertical: "market" });
    expect(homeCategorySearch("Pizza")).toEqual({ category: "Pizza" });
    expect(homeCategorySearch("__flash__")).toEqual({ flash: true });
    expect(homeCategorySearch("")).toEqual({});
  });

  it("keeps market products under Mercado whatever their product category", () => {
    const banana = { category: "Hortifruti", storeKind: "market" };
    const burger = { category: "Lanches", storeKind: "restaurant", flash: true };
    expect(matchesHomeCategory(banana, "Mercado")).toBe(true);
    expect(matchesHomeCategory(burger, "Mercado")).toBe(false);
    expect(matchesHomeCategory(burger, "Lanches")).toBe(true);
    expect(matchesHomeCategory(burger, "__flash__")).toBe(true);
    expect(matchesHomeCategory(banana, "")).toBe(true);
  });
});
