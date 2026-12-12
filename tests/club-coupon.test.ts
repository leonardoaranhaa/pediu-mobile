import { PgDialect } from "drizzle-orm/pg-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "../server/db";
import {
  CLUB_COUPON_PREFIX,
  generateClubCouponCode,
  normalizeCouponCode,
} from "../server/domain/coupons";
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

// The code QA got from the Club before the fix: stored with lowercase hex.
const LEGACY_CODE = "CLUBE13a3574fc9b2872fb99cbfbd5c";

function clubCoupon(code: string) {
  return {
    id: 77,
    code,
    type: "fixed",
    value: "5.00",
    minSubtotal: "0.00",
    maxDiscount: "5.00",
    active: 1,
    expiresAt: new Date(Date.now() + 86_400_000),
    usageLimit: 1,
    perUserLimit: 1,
    usedCount: 0,
    ownerUserId: customer.id,
    isPublic: 0,
    createdAt: new Date(),
  };
}

/** Postgres compares upper(code) with this parameter. */
function lookupParameter(typed: string) {
  const query = new PgDialect().sqlToQuery(db.couponCodeMatches(typed));
  expect(query.sql).toBe('upper("pediu_coupons"."code") = $1');
  return query.params[0];
}

describe("Club coupon codes", () => {
  it("are short, uppercase and avoid look-alike characters", () => {
    const code = generateClubCouponCode();
    expect(code).toMatch(/^CLUBE-[2-9A-HJ-NP-Z]{8}$/);
    expect(code.startsWith(CLUB_COUPON_PREFIX)).toBe(true);
    expect(normalizeCouponCode(code)).toBe(code);
  });

  it("spread over all 32 symbols and do not repeat", () => {
    expect(
      generateClubCouponCode(() => new Uint8Array([0, 1, 2, 31, 32, 33, 254, 255])),
    ).toBe("CLUBE-234Z23YZ");
    const codes = new Set(Array.from({ length: 2000 }, () => generateClubCouponCode()));
    expect(codes.size).toBe(2000);
  });

  it("are found however the customer types them", () => {
    const issued = generateClubCouponCode();
    for (const typed of [issued, issued.toLowerCase(), `  ${issued.slice(0, 8).toLowerCase()}${issued.slice(8)} `]) {
      expect(lookupParameter(typed)).toBe(issued);
    }
  });

  it("still finds codes issued with lowercase letters", () => {
    // upper() of the stored legacy code is what the lookup compares against.
    const stored = LEGACY_CODE.toUpperCase();
    for (const typed of [LEGACY_CODE, LEGACY_CODE.toUpperCase(), LEGACY_CODE.toLowerCase()]) {
      expect(lookupParameter(typed)).toBe(stored);
    }
  });
});

describe("Club coupon at checkout", () => {
  beforeEach(() => {
    vi.spyOn(db, "getCustomerAddress").mockResolvedValue({
      id: 900,
      latitude: "-23.550520",
      longitude: "-46.633308",
    } as any);
    vi.spyOn(db, "getStoreById").mockResolvedValue({
      id: 7,
      ownerId: 10,
      name: "Loja Teste",
      deliveryFee: "5.00",
      isOpen: true,
      deliveryEnabled: 1,
      pickupEnabled: 0,
      deliveryRadiusKm: "5.00",
      latitude: "-23.550520",
      longitude: "-46.633308",
    } as any);
    vi.spyOn(db, "getAvailableProductForStore").mockResolvedValue({
      id: 101,
      storeId: 7,
      name: "Produto Teste",
      price: "20.00",
      available: 1,
    } as any);
  });

  afterEach(() => vi.restoreAllMocks());

  it("gives the R$ 5 discount for a code typed in lowercase", async () => {
    const issued = generateClubCouponCode();
    const lookup = vi.spyOn(db, "getCouponByCode").mockResolvedValue(clubCoupon(issued));

    const quote = await appRouter.createCaller({ user: customer } as any).pediu.checkout.quote({
      storeId: 7,
      addressId: 900,
      couponCode: issued.toLowerCase(),
      items: [{ productId: 101, quantity: 1 }],
    });

    expect(lookup).toHaveBeenCalledWith(issued.toLowerCase());
    expect(quote).toMatchObject({ couponCode: issued, discount: "5.00", total: "20.00" });
  });

  it("orders with a legacy code and redeems the stored row", async () => {
    vi.spyOn(db, "getCouponByCode").mockResolvedValue(clubCoupon(LEGACY_CODE));
    const createOrderWithPayment = vi
      .spyOn(db, "createOrderWithPayment")
      .mockResolvedValue({ orderId: 504, paymentId: 604 });

    await appRouter.createCaller({ user: customer } as any).pediu.orders.create({
      idempotencyKey: "test-order-club-legacy",
      storeId: 7,
      addressId: 900,
      total: "20.00",
      paymentMethod: "cash",
      couponCode: LEGACY_CODE.toUpperCase(),
      deliveryAddress: "Rua Teste, 10",
      items: [{ productId: 101, quantity: 1, unitPrice: "20.00" }],
    });

    // The order keeps the code as stored; redemption matches it ignoring case.
    expect(createOrderWithPayment).toHaveBeenCalledWith(
      expect.objectContaining({ couponCode: LEGACY_CODE, discount: "5.00", total: "20.00" }),
      [{ productId: 101, quantity: 1, unitPrice: "20.00" }],
      "cash",
    );
  });

  it("refuses a Club coupon once its single use is taken", async () => {
    vi.spyOn(db, "getCouponByCode").mockResolvedValue({
      ...clubCoupon(LEGACY_CODE),
      usedCount: 1,
    });

    // The quote keeps the order summary and says why the coupon did not apply.
    const quote = await appRouter.createCaller({ user: customer } as any).pediu.checkout.quote({
      storeId: 7,
      addressId: 900,
      couponCode: LEGACY_CODE,
      items: [{ productId: 101, quantity: 1 }],
    });
    expect(quote.couponError).toContain("limite de usos");
    expect(quote).toMatchObject({ couponCode: undefined, discount: "0.00", total: "25.00" });
    expect(quote.items).toHaveLength(1);

    // Placing the order with it is still refused.
    await expect(
      appRouter.createCaller({ user: customer } as any).pediu.orders.create({
        idempotencyKey: "test-order-club-used",
        storeId: 7,
        addressId: 900,
        total: "20.00",
        paymentMethod: "cash",
        couponCode: LEGACY_CODE,
        deliveryAddress: "Rua Teste, 10",
        items: [{ productId: 101, quantity: 1, unitPrice: "20.00" }],
      }),
    ).rejects.toThrow("limite de usos");
  });

  it("lists the customer's own Club coupons", async () => {
    const issued = generateClubCouponCode();
    const owned = vi.spyOn(db, "listOwnedCoupons").mockResolvedValue([
      { code: issued, type: "fixed", value: "5.00", minSubtotal: "0.00", maxDiscount: null, expiresAt: null },
    ]);

    await expect(
      appRouter.createCaller({ user: customer } as any).pediu.loyalty.coupons(),
    ).resolves.toEqual([{ code: issued, type: "fixed", value: "5.00", minSubtotal: "0.00", maxDiscount: null, expiresAt: null }]);
    expect(owned).toHaveBeenCalledWith(customer.id);
  });
});
