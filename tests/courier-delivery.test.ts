import { describe, expect, it } from "vitest";
import {
  collectOnDeliveryCopy,
  collectsOnDelivery,
  courierRequestNotice,
  deliveryConfirmationGap,
  isNetworkFailure,
} from "../lib/courier-delivery";

describe("what keeps \"Confirmar entrega\" from going through", () => {
  it("asks for the customer's code first", () => {
    // Found by QA: the button did nothing and said nothing with the code empty.
    expect(deliveryConfirmationGap({ code: "", paymentMethod: "card_debit", paymentReceived: false })).toEqual({
      step: "code",
      message: "Falta o código: peça ao cliente os 4 números que aparecem no app dele.",
    });
    expect(deliveryConfirmationGap({ code: "58", paymentMethod: "pix", paymentReceived: false })?.message).toBe(
      "O código tem 4 números e você digitou 2. Confira com o cliente.",
    );
  });

  it("then asks for the payment taken at the door", () => {
    // Found by QA: right code, card not marked as received, and no message.
    expect(deliveryConfirmationGap({ code: "5804", paymentMethod: "card_debit", paymentReceived: false })).toEqual({
      step: "payment",
      message: "Falta o pagamento: passe o cartão na maquininha e toque em \"Recebi no cartão\".",
    });
    expect(deliveryConfirmationGap({ code: "5804", paymentMethod: "cash", paymentReceived: false })?.message).toBe(
      "Falta o pagamento: receba o dinheiro e toque em \"Recebi o dinheiro\".",
    );
  });

  it("lets the delivery go once the code and the payment are there", () => {
    expect(deliveryConfirmationGap({ code: "5804", paymentMethod: "card_credit", paymentReceived: true })).toBeNull();
    // Paid in the app: nothing to collect at the door.
    expect(deliveryConfirmationGap({ code: "5804", paymentMethod: "pix", paymentReceived: false })).toBeNull();
    expect(collectsOnDelivery("pix")).toBe(false);
    expect(collectsOnDelivery("cash")).toBe(true);
  });
});

describe("courier step feedback", () => {
  const base = { pending: false, paused: false, slow: false, progressText: "Confirmando a entrega..." };

  it("shows progress while the request is out, and says when it is slow", () => {
    expect(courierRequestNotice({ ...base, pending: true })).toEqual({ tone: "progress", text: "Confirmando a entrega..." });
    expect(courierRequestNotice({ ...base, pending: true, slow: true })?.text).toContain("lenta");
  });

  it("says \"Sem internet\" instead of spinning while offline", () => {
    // Found by QA: "Confirmando..." stayed on screen with the connection down.
    expect(courierRequestNotice({ ...base, pending: true, paused: true })).toEqual({
      tone: "offline",
      text: "Sem internet. O app envia sozinho quando a conexão voltar.",
    });
    expect(courierRequestNotice({ ...base, errorMessage: "Network request failed" })).toEqual({
      tone: "offline",
      text: "Sem internet. Confira a conexão e toque de novo.",
    });
    // Position updates retry on their own, so they do not ask for a tap.
    expect(
      courierRequestNotice({ ...base, errorMessage: "Failed to fetch", offlineText: "Sem internet. Sua posição volta a ser enviada." })?.text,
    ).toBe("Sem internet. Sua posição volta a ser enviada.");
    expect(isNetworkFailure("TypeError: Failed to fetch")).toBe(true);
    expect(isNetworkFailure("O código não confere com o que o cliente mostrou.")).toBe(false);
  });

  it("keeps the server's reason readable and hides technical ones", () => {
    expect(courierRequestNotice({ ...base, errorMessage: "O código não confere com o que o cliente mostrou." })).toEqual({
      tone: "error",
      text: "O código não confere com o que o cliente mostrou.",
    });
    expect(courierRequestNotice({ ...base, errorMessage: "Failed query: update pediu_orders" })?.text).toBe(
      "Não foi possível concluir agora. Tente de novo em instantes.",
    );
    expect(courierRequestNotice(base)).toBeNull();
  });
});

describe("what the courier charges at the door (QA R3-58)", () => {
  it("says the total and the change to give back in cash", () => {
    const copy = collectOnDeliveryCopy({ paymentMethod: "cash", total: "34.90", changeFor: "50.00" });
    expect(copy?.offer).toBe("Dinheiro · cobrar R$\u00a034,90 · troco de R$\u00a015,10");
    expect(copy?.door).toContain("devolva R$\u00a015,10 de troco");
    expect(collectOnDeliveryCopy({ paymentMethod: "cash", total: "34.90" })?.offer).toContain("sem troco");
  });

  it("says the amount to pass on the card machine", () => {
    expect(collectOnDeliveryCopy({ paymentMethod: "card_debit", total: "58.00" })?.door).toBe(
      "2. Passe R$\u00a058,00 no débito na maquininha e marque abaixo",
    );
    expect(collectOnDeliveryCopy({ paymentMethod: "card_credit", total: 58 })?.offer).toContain("Crédito");
  });

  it("says nothing when the payment is not taken at the door", () => {
    expect(collectOnDeliveryCopy({ paymentMethod: "pix", total: "10.00" })).toBeNull();
    expect(collectOnDeliveryCopy({ paymentMethod: "cash", total: null })).toBeNull();
  });
});
