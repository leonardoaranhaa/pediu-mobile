import { describe, expect, it } from "vitest";
import {
  cancellationPolicyCopy,
  deliverySummaryCopy,
  savedCouponNote,
} from "../lib/checkout-copy";

describe("Pediu checkout confirmation cards", () => {
  it("shows only server-provided numeric time for Flash", () => {
    expect(
      deliverySummaryCopy({
        mode: "delivery",
        isFlash: true,
        flashEtaMaxMinutes: 25,
      }),
    ).toMatchObject({
      title: "Entrega Flash",
      label: "Previsão de até 25 min",
      icon: "bolt",
    });
  });

  it("does not invent a standard delivery duration", () => {
    const summary = deliverySummaryCopy({ mode: "delivery", isFlash: false });
    expect(summary.title).toBe("Entrega padrão");
    expect(summary.label).toContain("após o aceite");
    expect(summary.label).not.toMatch(/\d+\s*min/);
  });

  it("explains pickup and the real cancellation boundary", () => {
    expect(deliverySummaryCopy({ mode: "pickup" })).toMatchObject({
      title: "Retirada na loja",
      label: "Sem taxa de entrega",
    });
    expect(cancellationPolicyCopy).toHaveLength(3);
    expect(cancellationPolicyCopy[1].detail).toContain("deixa de estar disponível");
    expect(cancellationPolicyCopy[2].detail).toContain("cancelamento do pedido");
    expect(cancellationPolicyCopy[2].detail).toContain("cobrança");
  });
});

describe("coupon saved at checkout, as the bag says it (QA R4-20)", () => {
  it("says how much is missing below the minimum", () => {
    expect(savedCouponNote("QA04MIN60", 42, { minSubtotal: "60.00" })).toBe(
      "Cupom QA04MIN60 salvo: o desconto entra quando os produtos passarem de R$ 60,00. Faltam R$ 18,00.",
    );
  });
  it("promises the discount only when the rules are known and met", () => {
    expect(savedCouponNote("BEMVINDO", 80, { minSubtotal: "60.00" })).toMatch(/entra no fechamento do pedido\.$/);
    expect(savedCouponNote("LOJA10", 20, undefined)).toMatch(/se o pedido cumprir as regras/);
  });
});
