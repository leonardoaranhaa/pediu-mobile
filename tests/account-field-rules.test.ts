import { describe, expect, it } from "vitest";
import { maskPhoneTyping } from "../lib/br-fields";
import {
  addressFieldErrors,
  newPasswordError,
  phoneError,
  postalCodeError,
  resetCodeError,
  signupBlockerSummary,
  signupFieldErrors,
} from "../lib/signup-validation";

const FULL_ADDRESS = {
  recipientName: "Ana Souza",
  postalCode: "20040020",
  street: "Avenida Rio Branco",
  number: "51",
  neighborhood: "Centro",
  city: "Rio de Janeiro",
  state: "RJ",
};

describe("customer account field rules (QA round 2, front C)", () => {
  it("asks for the recipient instead of blaming the password (R2-03)", () => {
    expect(addressFieldErrors({ ...FULL_ADDRESS, recipientName: "" })).toEqual({
      recipientName: "Informe o nome de quem recebe.",
    });
    expect(addressFieldErrors(FULL_ADDRESS)).toEqual({});
  });

  it("says how many numbers a CEP or a reset code still needs (R2-89)", () => {
    expect(postalCodeError("2004002")).toBe("O CEP tem 8 números (falta 1).");
    expect(postalCodeError("20040020")).toBeUndefined();
    expect(resetCodeError("1234567")).toBe("O código tem 8 números (falta 1).");
    expect(resetCodeError("")).toBe("Informe o código de 8 números.");
    expect(resetCodeError("12345678")).toBeUndefined();
  });

  it("explains a short phone with an example, and leaves an empty one alone (R2-89)", () => {
    expect(phoneError("")).toBeUndefined();
    expect(phoneError("1199")).toBe("Telefone com DDD: faltam 6 números (ex.: (11) 98765-4321).");
    expect(phoneError("(11) 98765-4321")).toBeUndefined();
    expect(phoneError("+55 11 98765-4321")).toBeUndefined();
    const errors = signupFieldErrors({ name: "Ana", email: "ana@exemplo.com", password: "segredo123", phone: "1199" });
    expect(Object.keys(errors)).toEqual(["phone"]);
    expect(signupBlockerSummary(errors, true)).toBe("Para continuar, confira o telefone.");
  });

  it("masks a phone while typing but keeps an international prefix as typed", () => {
    expect(maskPhoneTyping("11987654321")).toBe("(11) 98765-4321");
    expect(maskPhoneTyping("+55 11 98765-4321")).toBe("+55 11 98765-4321");
  });

  it("refuses a new password equal to the current one before sending (R2-90)", () => {
    expect(newPasswordError("segredo123", "segredo123")).toBe("A nova senha precisa ser diferente da atual.");
    expect(newPasswordError("outra-senha", "segredo123")).toBeUndefined();
    expect(newPasswordError("curta", "segredo123")).toMatch(/8/);
  });
});
