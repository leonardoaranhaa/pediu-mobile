import { describe, expect, it } from "vitest";
import {
  courierDisplayName,
  courierIsAssigned,
  customerCourierLine,
  storeCourierLine,
  trackingEventLabel,
} from "../lib/order-copy";
import { COURIER_AT_STORE_EVENT } from "../shared/pilot-ops";

describe("courier progress copy", () => {
  it("tells the store who is coming and when the courier is there", () => {
    expect(storeCourierLine("to_store", "Carlos Lima Souza")).toBe("Motoboy Carlos Lima a caminho da loja");
    expect(storeCourierLine("at_store", "Carlos")).toBe("Motoboy Carlos chegou");
    expect(storeCourierLine("to_customer", "Carlos")).toBe("Saiu para entrega");
    expect(storeCourierLine("searching")).toBe("Procurando motoboy…");
    expect(storeCourierLine("waiting")).toBe("Nenhum motoboy aceitou ainda.");
    expect(storeCourierLine("none")).toBeNull();
  });

  it("does not repeat \"Motoboy\" for an account already named that way", () => {
    expect(courierDisplayName("Motoboy 1")).toBe("Motoboy 1");
    expect(courierDisplayName("  ")).toBe("Motoboy");
    expect(storeCourierLine("to_store", "Motoboy 1")).toBe("Motoboy 1 a caminho da loja");
  });

  it("hides the call button once a courier has the ride", () => {
    expect(courierIsAssigned("to_store")).toBe(true);
    expect(courierIsAssigned("at_store")).toBe(true);
    expect(courierIsAssigned("to_customer")).toBe(true);
    expect(courierIsAssigned("searching")).toBe(false);
    expect(courierIsAssigned("waiting")).toBe(false);
  });

  it("tells the customer the courier reached the store, in the status and the timeline", () => {
    expect(customerCourierLine("at_store")).toBe("O motoboy chegou na loja");
    expect(customerCourierLine("to_store")).toBe("Um motoboy aceitou e está indo até a loja");
    expect(customerCourierLine("waiting")).toBeNull();
    expect(trackingEventLabel(COURIER_AT_STORE_EVENT)).toBe("O motoboy chegou na loja");
    expect(trackingEventLabel("A caminho")).toBe("A caminho");
  });

  it("fits the arrival event in the 32 characters of the event column", () => {
    expect(COURIER_AT_STORE_EVENT.length).toBeLessThanOrEqual(32);
  });
});
