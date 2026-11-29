import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import * as push from "../server/push";

const customer = {
  id: 20,
  openId: "customer-20",
  name: "Cliente Teste",
  email: "cliente@test.local",
  loginMethod: "test",
  role: "user" as const,
  lastSignedIn: new Date(),
};

describe("Pediu order/payment consistency", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("persists the order and its payment through one transactional database operation", async () => {
    vi.spyOn(db, "getStoreById").mockResolvedValue({
      id: 7,
      ownerId: 30,
      name: "Loja Teste",
      isOpen: 1,
      deliveryFee: "5.00",
      deliveryEnabled: 1,
      pickupEnabled: 0,
      deliveryRadiusKm: "5.00",
      latitude: "-23.550520",
      longitude: "-46.633308",
      pixKey: "pix@test.local",
    } as any);
    vi.spyOn(db, "getCustomerAddress").mockResolvedValue({
      id: 900,
      latitude: "-23.550520",
      longitude: "-46.633308",
      street: "Rua Teste",
      number: "10",
      complement: null,
      neighborhood: "Centro",
      city: "São Paulo",
      state: "SP",
      postalCode: "01311000",
    } as any);
    vi.spyOn(db, "getAvailableProductForStore").mockResolvedValue({
      id: 101,
      storeId: 7,
      name: "Produto",
      category: "Lanches",
      price: "30.00",
      available: 1,
    } as any);

    const atomicCreate = vi
      .spyOn(db, "createOrderWithPayment")
      .mockResolvedValue({
        orderId: 501,
        paymentId: 701,
      });
    const legacyOrder = vi.spyOn(db, "createOrder");
    const legacyPayment = vi.spyOn(db, "createOrderPayment");
    vi.spyOn(push, "sendPushToUser").mockRejectedValue(
      new Error("push unavailable"),
    );

    const caller = appRouter.createCaller({ user: customer } as any);
    const result = await caller.pediu.orders.create({
      idempotencyKey: "test-atomic-order",
      storeId: 7,
      total: "35.00",
      paymentMethod: "pix",
      addressId: 900,
      items: [{ productId: 101, quantity: 1, unitPrice: "999.99" }],
    });

    expect(atomicCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 20,
        storeId: 7,
        total: "35.00",
        couponCode: undefined,
        discount: "0.00",
        deliveryAddress: "Rua Teste, 10, Centro · São Paulo/SP, 01311000",
        fulfillmentMode: "delivery",
        deliveryFeeSnapshot: "5.00",
        idempotencyKey: "test-atomic-order",
        isFlash: 0,
        tipAmount: "0.00",
        tipDestination: "courier",
        fulfillment: "standard",
        deliveryCode: expect.stringMatching(/^\d{4}$/),
        changeFor: undefined,
        destinationLatitude: "-23.550520",
        destinationLongitude: "-46.633308",
      }),
      [{ productId: 101, quantity: 1, unitPrice: "30.00" }],
      "pix",
    );
    expect(legacyOrder).not.toHaveBeenCalled();
    expect(legacyPayment).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      orderId: 501,
      paymentId: 701,
      status: "Pendente",
    });
  });

  it("answers a double tap with the order the first tap created, even when the second one runs out of stock", async () => {
    // Found by the usage simulation: with the last cans in stock, the second of
    // two simultaneous taps failed on the stock the first had just reserved, so
    // the app showed an error for an order that existed.
    vi.spyOn(db, "getStoreById").mockResolvedValue({
      id: 7,
      ownerId: 30,
      name: "Loja Teste",
      isOpen: 1,
      deliveryFee: "5.00",
      deliveryEnabled: 1,
      pickupEnabled: 0,
      deliveryRadiusKm: "5.00",
      latitude: "-23.550520",
      longitude: "-46.633308",
      pixKey: "pix@test.local",
    } as any);
    vi.spyOn(db, "getCustomerAddress").mockResolvedValue({
      id: 900,
      latitude: "-23.550520",
      longitude: "-46.633308",
      street: "Rua Teste",
      number: "10",
      complement: null,
      neighborhood: "Centro",
      city: "São Paulo",
      state: "SP",
      postalCode: "01311000",
    } as any);
    vi.spyOn(db, "getAvailableProductForStore").mockResolvedValue({
      id: 101,
      storeId: 7,
      name: "Refrigerante",
      category: "Bebidas",
      price: "30.00",
      available: 1,
    } as any);
    vi.spyOn(db, "getOrderByIdempotencyKey")
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue({ id: 501, status: "Pendente", storeId: 7, total: "35.00" } as any);
    vi.spyOn(db, "getPaymentForOrder").mockResolvedValue({ id: 701 } as any);
    vi.spyOn(db, "createOrderWithPayment").mockRejectedValue(
      new Error("Estoque insuficiente para o produto Refrigerante"),
    );
    vi.spyOn(push, "sendPushToUser").mockResolvedValue(undefined as any);

    const caller = appRouter.createCaller({ user: customer } as any);
    const result = await caller.pediu.orders.create({
      idempotencyKey: "test-double-tap-order",
      storeId: 7,
      total: "35.00",
      paymentMethod: "cash",
      addressId: 900,
      items: [{ productId: 101, quantity: 1, unitPrice: "30.00" }],
    });

    expect(result).toMatchObject({ orderId: 501, paymentId: 701, status: "Pendente" });
  });
});
