import { describe, expect, it } from "vitest";
import {
  CHECKOUT_DRAFT_MAX_AGE_MS,
  checkoutDraftKey,
  parseCheckoutDraft,
} from "../lib/checkout-draft";
import {
  brl,
  cancelOrderConfirmation,
  CANCEL_ORDER_CONFIRMATION,
  customerOrderStatusLabel,
  orderDiscountLine,
  orderLinePrice,
  orderMoneyLines,
  paymentMethodName,
  STORE_ORDER_OFFLINE,
} from "../lib/order-copy";

describe("customer order copy (QA round 2)", () => {
  it("says Aguardando PIX while the PIX of a new order is unpaid (R2-56)", () => {
    expect(customerOrderStatusLabel("Pendente", true)).toBe("Aguardando PIX");
    expect(customerOrderStatusLabel("Pendente", false)).toBe("Pedido recebido");
    expect(customerOrderStatusLabel("Aceito", true)).toBe("Pedido aceito");
  });

  it("names the order in the cancel question (R2-35)", () => {
    expect(cancelOrderConfirmation({ id: 8, storeName: "Loja Simulada 5" })).toMatchObject({
      title: "Cancelar o pedido #8 da Loja Simulada 5?",
      message: CANCEL_ORDER_CONFIRMATION.message,
      confirmText: "Cancelar pedido",
      cancelText: "Manter pedido",
    });
    expect(cancelOrderConfirmation({ id: 9, storeName: " " }).title).toBe(
      "Cancelar o pedido #9?",
    );
  });

  it("keeps R$ and the value together (R2-68)", () => {
    expect(brl("23")).toBe("R$ 23,00");
    expect(brl(5.5)).toBe("R$ 5,50");
    expect(brl(null)).toBe("R$ 0,00");
  });

  it("describes the coupon discount of a placed order (R2-65)", () => {
    expect(orderDiscountLine({ couponCode: "CLUBE-FQM4CSNE", discount: "5.00" })).toBe(
      "Cupom CLUBE-FQM4CSNE: − R$ 5,00",
    );
    expect(orderDiscountLine({ couponCode: null, discount: "3.60" })).toBe(
      "Desconto: − R$ 3,60",
    );
    expect(orderDiscountLine({ couponCode: "X", discount: "0.00" })).toBeNull();
    expect(orderDiscountLine({})).toBeNull();
  });
});

describe("saved checkout choices (R2-19, R2-34)", () => {
  const now = 1_800_000_000_000;
  const saved = (value: object) =>
    JSON.stringify({
      storeId: 7,
      paymentMethod: "cash",
      tipAmount: 2,
      couponCode: "clube-fqm4csne ",
      fulfillment: "standard",
      fulfillmentMode: "delivery",
      changeFor: "50,00",
      savedAt: now - 60_000,
      ...value,
    });

  it("brings back payment, tip and coupon for the same store", () => {
    expect(parseCheckoutDraft(saved({}), 7, now)).toMatchObject({
      paymentMethod: "cash",
      tipAmount: 2,
      couponCode: "CLUBE-FQM4CSNE",
      changeFor: "50,00",
    });
  });

  it("ignores another store, an old draft and broken data", () => {
    expect(parseCheckoutDraft(saved({}), 8, now)).toBeNull();
    expect(
      parseCheckoutDraft(saved({ savedAt: now - CHECKOUT_DRAFT_MAX_AGE_MS - 1 }), 7, now),
    ).toBeNull();
    expect(parseCheckoutDraft("{not json", 7, now)).toBeNull();
    expect(parseCheckoutDraft(null, 7, now)).toBeNull();
  });

  it("falls back to safe values for unknown fields", () => {
    expect(
      parseCheckoutDraft(
        saved({ paymentMethod: "boleto", tipAmount: -3, fulfillment: "rocket", fulfillmentMode: "drone" }),
        7,
        now,
      ),
    ).toMatchObject({
      paymentMethod: "pix",
      tipAmount: 0,
      fulfillment: "standard",
      fulfillmentMode: "delivery",
    });
  });

  it("keeps store credit as a saved choice; checkout drops it if the store has none", () => {
    expect(parseCheckoutDraft(saved({ paymentMethod: "fiado" }), 7, now)?.paymentMethod).toBe("fiado");
  });

  it("is kept per account", () => {
    expect(checkoutDraftKey(20)).not.toBe(checkoutDraftKey(21));
  });

  it("keeps the order key so a lost answer is not sent as a new order (R3-47)", () => {
    expect(
      parseCheckoutDraft(saved({ idempotencyKey: "checkout-1-abc12345" }), 7, now)?.idempotencyKey,
    ).toBe("checkout-1-abc12345");
    expect(parseCheckoutDraft(saved({ idempotencyKey: "short" }), 7, now)?.idempotencyKey).toBeUndefined();
    expect(parseCheckoutDraft(saved({}), 7, now)?.idempotencyKey).toBeUndefined();
  });
});

describe("store order actions offline (QA R3-10)", () => {
  it("says the order did not change instead of queueing the action", () => {
    expect(STORE_ORDER_OFFLINE).toContain("Sem conexão");
    expect(STORE_ORDER_OFFLINE).toContain("O pedido não mudou");
  });
});

describe("store order card money lines (QA R3-59)", () => {
  it("shows delivery, tip and coupon so the total adds up", () => {
    expect(
      orderMoneyLines({
        fulfillmentMode: "delivery",
        deliveryFeeSnapshot: "7.00",
        tipAmount: "2.00",
        couponCode: "CLUBE-AB12",
        discount: "5.00",
      }),
    ).toEqual(["Entrega: R$\u00a07,00", "Gorjeta: R$\u00a02,00", "Cupom CLUBE-AB12: − R$\u00a05,00"]);
  });

  it("leaves out what the order does not have", () => {
    expect(orderMoneyLines({ fulfillmentMode: "pickup", deliveryFeeSnapshot: "7.00" })).toEqual([]);
    expect(orderMoneyLines({})).toEqual([]);
  });
});

describe("payment method on the tracking screen (QA R3-60)", () => {
  it("does not call card on delivery cash", () => {
    expect(paymentMethodName("card_debit")).toBe("Cartão de débito na entrega");
    expect(paymentMethodName("card_credit")).toBe("Cartão de crédito na entrega");
    expect(paymentMethodName("cash")).toBe("Dinheiro");
    expect(paymentMethodName("pix")).toBe("PIX");
  });
});

describe("store order line price (QA R4-16)", () => {
  it("says the line total and the unit price when there is more than one", () => {
    expect(orderLinePrice(2, "8.50")).toBe("R$ 17,00 (R$ 8,50 cada)");
    expect(orderLinePrice(1, "16.00")).toBe("R$ 16,00");
    expect(orderLinePrice(3, 0.1)).toBe("R$ 0,30 (R$ 0,10 cada)");
  });
});
