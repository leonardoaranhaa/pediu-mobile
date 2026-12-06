import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "../server/db";
import { unavailableItemMessage } from "../server/domain/checkout";
import { appRouter } from "../server/routers";

const customer = {
  id: 20,
  openId: "customer-20",
  name: "Cliente Teste",
  email: "cliente@test.local",
  loginMethod: "test",
  role: "user" as const,
  lastSignedIn: new Date(),
};

const store = {
  id: 7,
  ownerId: 10,
  name: "Loja Simulada 5",
  deliveryFee: "7.00",
  isOpen: true,
  deliveryEnabled: 1,
  pickupEnabled: 0,
  deliveryRadiusKm: "5.00",
  latitude: "-23.550520",
  longitude: "-46.633308",
};

const caller = () => appRouter.createCaller({ user: customer } as any);

describe("checkout quote (QA round 2)", () => {
  beforeEach(() => {
    vi.spyOn(db, "getCustomerAddress").mockResolvedValue({
      id: 900,
      latitude: "-23.550520",
      longitude: "-46.633308",
    } as any);
    vi.spyOn(db, "getStoreById").mockResolvedValue(store as any);
  });

  afterEach(() => vi.restoreAllMocks());

  it("names the sold-out item and says what to do (R2-01)", async () => {
    vi.spyOn(db, "getAvailableProductForStore").mockResolvedValue(undefined);
    vi.spyOn(db, "getProductForStore").mockResolvedValue({
      id: 102,
      storeId: 7,
      name: "Batata frita",
      available: 0,
    } as any);

    await expect(
      caller().pediu.checkout.quote({
        storeId: 7,
        addressId: 900,
        items: [{ productId: 102, quantity: 2 }],
      }),
    ).rejects.toThrow("Batata frita esgotou ou saiu do cardápio. Tire o item da sacola para continuar.");
  });

  it("has a plain sentence when the item is gone from the store", () => {
    expect(unavailableItemMessage(undefined)).toBe(
      "Um item da sacola não está mais à venda. Revise a sacola para continuar.",
    );
    expect(unavailableItemMessage("  Açaí 500 ml ")).toMatch(/^Açaí 500 ml esgotou/);
  });

  it("keeps the order summary when the coupon is refused (R2-20)", async () => {
    vi.spyOn(db, "getAvailableProductForStore").mockResolvedValue({
      id: 101,
      storeId: 7,
      name: "Açaí",
      price: "21.00",
      available: 1,
    } as any);
    vi.spyOn(db, "getCouponByCode").mockResolvedValue(undefined);

    const quote = await caller().pediu.checkout.quote({
      storeId: 7,
      addressId: 900,
      couponCode: "BEMVIDNDO10",
      items: [{ productId: 101, quantity: 1 }],
    });

    expect(quote.couponError).toBe("Cupom inválido, inativo ou expirado");
    expect(quote).toMatchObject({
      couponCode: undefined,
      discount: "0.00",
      subtotal: "21.00",
      deliveryFee: "7.00",
      total: "28.00",
    });
    expect(quote.items[0]).toMatchObject({ name: "Açaí", quantity: 1 });
  });

  it("has no coupon error without a coupon", async () => {
    vi.spyOn(db, "getAvailableProductForStore").mockResolvedValue({
      id: 101,
      storeId: 7,
      name: "Açaí",
      price: "21.00",
      available: 1,
    } as any);

    const quote = await caller().pediu.checkout.quote({
      storeId: 7,
      addressId: 900,
      items: [{ productId: 101, quantity: 1 }],
    });
    expect(quote.couponError).toBeUndefined();
  });
});

describe("bag availability (R2-01)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the items that can no longer be sold, once each", async () => {
    const lookup = vi
      .spyOn(db, "getAvailableProductForStore")
      .mockImplementation(async (productId: number) =>
        productId === 102 ? undefined : ({ id: productId, storeId: 7 } as any),
      );

    await expect(
      caller().pediu.checkout.availability({ storeId: 7, productIds: [101, 102, 102, 103] }),
    ).resolves.toEqual({ unavailableProductIds: [102] });
    expect(lookup).toHaveBeenCalledTimes(3);
    expect(lookup).toHaveBeenCalledWith(102, 7);
  });
});

describe("order tracking data (R2-56, R2-65)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns the store name, the payment state and the price breakdown", async () => {
    const order = {
      id: 9,
      customerId: customer.id,
      storeId: 7,
      status: "Pendente",
      total: "23.00",
      couponCode: "CLUBE-FQM4CSNE",
      discount: "5.00",
      deliveryFeeSnapshot: "7.00",
      tipAmount: "0.00",
      deliveryCode: "1234",
    };
    vi.spyOn(db, "getOrderForUser").mockResolvedValue(order as any);
    vi.spyOn(db, "enrichOrdersForStore").mockImplementation(async (rows: any[]) =>
      rows.map((row) => ({ ...row, lines: [], paymentMethod: "pix", paymentLabel: "PIX" })),
    );
    vi.spyOn(db, "getStoreById").mockResolvedValue(store as any);
    const paymentLookup = vi
      .spyOn(db, "getPaymentForOrder")
      .mockResolvedValue({ id: 44, status: "pending", method: "pix" } as any);

    const result = await caller().pediu.orders.get({ orderId: 9 });

    expect(result).toMatchObject({
      storeName: "Loja Simulada 5",
      paymentId: 44,
      paymentStatus: "pending",
      couponCode: "CLUBE-FQM4CSNE",
      discount: "5.00",
      deliveryFeeSnapshot: "7.00",
    });
    // The payment lookup is scoped to the signed-in customer.
    expect(paymentLookup).toHaveBeenCalledWith(9, customer.id);
  });

  it("has no payment for someone who is not the customer", async () => {
    vi.spyOn(db, "getOrderForUser").mockResolvedValue({
      id: 9,
      customerId: 99,
      storeId: 7,
      status: "Aceito",
      total: "23.00",
    } as any);
    vi.spyOn(db, "enrichOrdersForStore").mockImplementation(async (rows: any[]) => rows as any);
    vi.spyOn(db, "getStoreById").mockResolvedValue(store as any);
    vi.spyOn(db, "getPaymentForOrder").mockResolvedValue(undefined);

    await expect(caller().pediu.orders.get({ orderId: 9 })).resolves.toMatchObject({
      paymentId: null,
      paymentStatus: null,
    });
  });
});
