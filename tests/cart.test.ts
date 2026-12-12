import { describe, expect, it } from "vitest";
import { addProductToCart, cartDeliveryFee, cartLineLabel, cartQuantityLabel, cartUnitPriceLabel, cartFlashEligible, cartItemCount, cartStoreKind, cartSubtotal, cartTotal, cartNoteForOrder, updateCartNote, updateCartQuantity, type CartProduct } from "../lib/cart";

const burger: CartProduct = {
  id: 1,
  storeId: 7,
  name: "Hambúrguer",
  storeName: "Loja 7",
  category: "Lanches",
  price: "18.00",
  deliveryFee: "5.00",
  storeKind: "restaurant",
  flashEnabled: true,
};
const dessert: CartProduct = { ...burger, id: 2, name: "Bolo", category: "Doces", price: "12.50" };
const otherStore: CartProduct = { ...burger, id: 3, storeId: 8, storeName: "Loja 8" };
const banana: CartProduct = {
  id: 4,
  storeId: 9,
  name: "Banana",
  storeName: "Mercado",
  category: "Hortifruti",
  price: "3.00",
  deliveryFee: "2.00",
  storeKind: "market",
  flashEnabled: false,
};

describe("cart domain", () => {
  it("merges repeated products and calculates subtotal, delivery and total", () => {
    const first = addProductToCart([], burger);
    const second = addProductToCart(first.items, burger, 2);
    const withDessert = addProductToCart(second.items, dessert);

    expect(withDessert.items).toHaveLength(2);
    expect(cartItemCount(withDessert.items)).toBe(4);
    expect(cartSubtotal(withDessert.items)).toBe(66.5);
    expect(cartDeliveryFee(withDessert.items)).toBe(5);
    expect(cartTotal(withDessert.items)).toBe(71.5);
    expect(cartStoreKind(withDessert.items)).toBe("restaurant");
    expect(cartFlashEligible(withDessert.items)).toBe(true);
  });

  it("rejects a product from another store without changing the cart", () => {
    const current = addProductToCart([], burger).items;
    const result = addProductToCart(current, otherStore);

    expect(result.error).toContain("mesma loja");
    expect(result.items).toEqual(current);
  });

  it("blocks multi-vertical bags (market + restaurant)", () => {
    const current = addProductToCart([], burger).items;
    const result = addProductToCart(current, banana);

    expect(result.error).toMatch(/Mercado|Restaurante/);
    expect(result.error).toContain("Não misture");
    expect(result.items).toEqual(current);
  });

  it("removes an item when quantity reaches zero", () => {
    const current = addProductToCart([], burger, 2).items;
    expect(updateCartQuantity(current, burger.id, 1)[0]?.quantity).toBe(1);
    expect(updateCartQuantity(current, burger.id, 0)).toEqual([]);
  });

  it("stores a bounded item note", () => {
    const current = addProductToCart([], burger).items;
    // Typed one key at a time: the space before the next word must survive.
    expect(updateCartNote(current, burger.id, "sem ")[0]?.note).toBe("sem ");
    expect(updateCartNote(current, burger.id, "sem sal por favor")[0]?.note).toBe("sem sal por favor");
    expect(cartNoteForOrder("  sem cebola  ")).toBe("sem cebola");
    expect(cartNoteForOrder("   ")).toBeUndefined();
    expect(updateCartNote(current, burger.id, "   ")[0]?.note).toBeUndefined();
  });

  it("keeps two sizes of the same product on separate lines", () => {
    const grande = {
      ...burger,
      price: "28.00",
      options: [{ id: 12, groupId: 1, groupName: "Tamanho", name: "Grande", priceDelta: "10.00" }],
    };
    const broto = {
      ...burger,
      options: [{ id: 11, groupId: 1, groupName: "Tamanho", name: "Broto", priceDelta: "0.00" }],
    };
    const bag = addProductToCart(addProductToCart([], grande).items, broto).items;
    expect(bag).toHaveLength(2);
    expect(cartSubtotal(bag)).toBe(46);
    const again = addProductToCart(bag, grande).items;
    expect(again).toHaveLength(2);
    expect(again.find((item) => item.options?.[0]?.id === 12)?.quantity).toBe(2);
  });
});

describe("items sold by weight in the bag (QA R3-35)", () => {
  const banana = { quantity: 2, name: "Banana prata", price: "6.90", saleUnit: "kg" };
  it("says kilos, not pieces", () => {
    expect(cartQuantityLabel(banana)).toBe("2 kg");
    expect(cartLineLabel(banana)).toBe("2 kg · Banana prata");
    expect(cartUnitPriceLabel(banana)).toBe("R$ 6,90 / kg");
    expect(cartLineLabel({ quantity: 2, name: "X-Burguer" })).toBe("2 × X-Burguer");
    expect(cartUnitPriceLabel({ price: "10" })).toBe("R$ 10,00 cada");
  });

  it("counts a weighed line as one item", () => {
    const items = [
      { ...banana, id: 1, storeId: 5, storeName: "M", category: "Hortifruti", deliveryFee: "0" },
      { id: 2, storeId: 5, storeName: "M", name: "Arroz", category: "Mercearia", price: "20", deliveryFee: "0", quantity: 3 },
    ];
    expect(cartItemCount(items)).toBe(4);
  });
});
