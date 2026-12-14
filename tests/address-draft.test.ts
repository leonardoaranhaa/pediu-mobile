import { describe, expect, it } from "vitest";
import { EMPTY_ADDRESS_FORM, addressFormChanged, applyCepPlace, parseAddressDraft } from "../lib/address-draft";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const form = { ...EMPTY_ADDRESS_FORM, label: "Academia", postalCode: "01310100", street: "Av. Paulista", number: "900" };

describe("address being typed survives reopening the app (QA R3-31)", () => {
  it("brings back the fields and the pin of the same CEP", () => {
    const raw = JSON.stringify({ form, editingId: null, pin: { latitude: -23.56, longitude: -46.65 }, pinCep: "01310100", savedAt: NOW - 60_000 });
    const draft = parseAddressDraft(raw, NOW);
    expect(draft?.form.street).toBe("Av. Paulista");
    expect(draft?.pin).toEqual({ latitude: -23.56, longitude: -46.65 });
  });

  it("drops a pin placed for another CEP (QA R3-24)", () => {
    const raw = JSON.stringify({ form, editingId: 3, pin: { latitude: -22.9, longitude: -43.17 }, pinCep: "20040020", savedAt: NOW });
    const draft = parseAddressDraft(raw, NOW);
    expect(draft?.pin).toBeNull();
    expect(draft?.editingId).toBe(3);
  });

  it("ignores old, broken or empty drafts", () => {
    expect(parseAddressDraft(JSON.stringify({ form, savedAt: NOW - 2 * 86_400_000 }), NOW)).toBeNull();
    expect(parseAddressDraft("{oops", NOW)).toBeNull();
    expect(parseAddressDraft(JSON.stringify({ form: EMPTY_ADDRESS_FORM, editingId: null, savedAt: NOW }), NOW)).toBeNull();
  });

  it("does not count the starting \"Casa\" as a change (QA R3-26)", () => {
    expect(addressFormChanged(EMPTY_ADDRESS_FORM)).toBe(false);
    expect(addressFormChanged({ ...EMPTY_ADDRESS_FORM, label: "Mãe" })).toBe(true);
  });
});

describe("changing the CEP (QA R4-17)", () => {
  const rio = { street: "Avenida Rio Branco", neighborhood: "Centro", city: "Rio de Janeiro", state: "RJ" };
  const sp = { street: "Avenida Paulista", neighborhood: "Bela Vista", city: "São Paulo", state: "SP" };
  it("replaces what the previous CEP filled", () => {
    const filled = applyCepPlace({ ...EMPTY_ADDRESS_FORM, postalCode: "20040020" }, rio, null);
    expect(filled.city).toBe("Rio de Janeiro");
    const changed = applyCepPlace({ ...filled, postalCode: "01310100" }, sp, rio);
    expect(changed).toMatchObject(sp);
  });
  it("keeps what the person typed", () => {
    const typed = { ...EMPTY_ADDRESS_FORM, ...rio, street: "Rua que eu digitei" };
    expect(applyCepPlace(typed, sp, rio).street).toBe("Rua que eu digitei");
    expect(applyCepPlace(typed, sp, rio).city).toBe("São Paulo");
  });
  it("clears a field the new CEP does not have, if the old CEP filled it", () => {
    expect(applyCepPlace({ ...EMPTY_ADDRESS_FORM, ...rio }, { ...sp, street: "" }, rio).street).toBe("");
  });
});
