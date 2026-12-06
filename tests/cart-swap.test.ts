import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "web" }, Alert: { alert: vi.fn() } }));

import { addProductToCart, type CartProduct } from "../lib/cart";
import { addOrOfferBagSwap } from "../lib/cart-swap";
import { rememberProductDraft, takeProductDraft } from "../lib/product-draft";

const burger: CartProduct = {
  id: 1,
  storeId: 10,
  name: "X-Burguer",
  storeName: "Loja Simulada 1",
  category: "Lanches",
  price: "25.00",
  deliveryFee: "5.00",
  storeKind: "restaurant",
};
const acai: CartProduct = { ...burger, id: 2, storeId: 20, name: "Açaí", storeName: "Loja Simulada 3" };
const banana: CartProduct = { ...burger, id: 3, storeId: 30, name: "Banana", storeName: "Mercado", storeKind: "market" };

afterEach(() => vi.unstubAllGlobals());

describe("bag from another store (R2-23)", () => {
  it("marks the refusal as a conflict naming the store in the bag", () => {
    const bag = addProductToCart([], burger).items;
    expect(addProductToCart(bag, acai).conflict).toEqual({ storeName: "Loja Simulada 1" });
    expect(addProductToCart(bag, banana).conflict).toEqual({ storeName: "Loja Simulada 1" });
    expect(addProductToCart(bag, burger).conflict).toBeUndefined();
  });

  it("swaps the bag when the customer confirms", async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("window", { confirm });
    let bag = addProductToCart([], burger).items;
    const add = (options?: { replaceCart?: boolean }) => {
      const result = addProductToCart(options?.replaceCart ? [] : bag, acai);
      if (!result.error) bag = result.items;
      return { ok: !result.error, error: result.error, conflict: result.conflict };
    };
    const result = await addOrOfferBagSwap(add, "Açaí");
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("Loja Simulada 1"));
    expect(result.ok).toBe(true);
    expect(bag.map((item) => item.id)).toEqual([2]);
  });

  it("keeps the bag when the customer declines", async () => {
    vi.stubGlobal("window", { confirm: vi.fn(() => false) });
    const bag = addProductToCart([], burger).items;
    const add = vi.fn((options?: { replaceCart?: boolean }) => {
      const result = addProductToCart(options?.replaceCart ? [] : bag, acai);
      return { ok: !result.error, error: result.error, conflict: result.conflict };
    });
    const result = await addOrOfferBagSwap(add, "Açaí");
    expect(result).toMatchObject({ ok: false, cancelled: true });
    expect(add).toHaveBeenCalledTimes(1);
  });
});

describe("product choices across sign-in (R2-86)", () => {
  it("gives the choices back once, for the same product only", () => {
    rememberProductDraft(7, { selected: { 3: [11] }, quantity: 2 });
    expect(takeProductDraft(8)).toBeNull();
    expect(takeProductDraft(7)).toEqual({ selected: { 3: [11] }, quantity: 2 });
    expect(takeProductDraft(7)).toBeNull();
  });
});
