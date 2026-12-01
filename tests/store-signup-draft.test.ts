import { describe, expect, it } from "vitest";
import {
  DRAFT_PHOTO_LIMIT,
  EMPTY_STORE_SIGNUP,
  buildStoreSignupDraft,
  parseStoreSignupDraft,
  storeSignupDraftHasProgress,
  storeSignupDraftKey,
  storeSignupPhotoNotice,
  storeSignupResumeStep,
  storeSignupStepProblem,
  storeSignupStoppedAt,
  type StoreSignupFields,
} from "../lib/store-signup-draft";

// Steps 1 to 4 filled, as in the QA run that closed the app on step 4.
const upToResponsible: StoreSignupFields = {
  ...EMPTY_STORE_SIGNUP,
  tradeName: "Lojinha da Marina",
  legalName: "Marina Comércio de Alimentos LTDA",
  phone: "(11) 98765-4321",
  taxId: "11.222.333/0001-81",
  address: "Avenida Paulista, 1000 - Bela Vista, São Paulo - SP",
  cep: "01310100",
  door: "1000",
  city: "São Paulo",
  pin: { latitude: -23.5649, longitude: -46.6519 },
  responsibleName: "Marina Souza",
  responsibleTaxId: "123.456.789-09",
  responsiblePhone: "(11) 91234-5678",
};

const roundTrip = (fields: StoreSignupFields, step: Parameters<typeof buildStoreSignupDraft>[0]) =>
  parseStoreSignupDraft(JSON.stringify(buildStoreSignupDraft(step, fields)));

describe("store sign-up draft", () => {
  it("reopens on the step the merchant was on, with what was typed", () => {
    // Found by QA: closing the app on step 4 reopened step 1, all blank.
    const draft = roundTrip(upToResponsible, "responsible");
    expect(draft?.fields).toEqual(upToResponsible);
    expect(storeSignupResumeStep(draft!)).toBe("responsible");
    expect(storeSignupStoppedAt("responsible")).toBe("Você parou no passo 4 de 8: Responsável.");
  });

  it("goes back to an earlier step that lost a required answer", () => {
    const draft = roundTrip({ ...upToResponsible, pin: null }, "pix");
    expect(storeSignupResumeStep(draft!)).toBe("address");
  });

  it("keeps a small store photo and asks again, naming the step, for a big one", () => {
    const small = `data:image/jpeg;base64,${"a".repeat(1_000)}`;
    expect(roundTrip({ ...upToResponsible, logo: small }, "fiscal")?.fields.logo).toBe(small);

    const big = `data:image/jpeg;base64,${"a".repeat(DRAFT_PHOTO_LIMIT)}`;
    const stored = buildStoreSignupDraft("fiscal", { ...upToResponsible, logo: big });
    expect(stored.fields.logo).toBeUndefined();
    expect(JSON.stringify(stored).length).toBeLessThan(5_000);
    const draft = parseStoreSignupDraft(JSON.stringify(stored))!;
    expect(storeSignupPhotoNotice(draft)).toBe(
      "A foto da loja era grande demais para ficar guardada no celular. Escolha de novo no passo 7 (Foto da loja).",
    );
    // The request survives later saves until a new photo is picked.
    const resaved = buildStoreSignupDraft("fiscal", draft.fields, { photoMissing: draft.photoDropped });
    expect(resaved.photoDropped).toBe(true);
    expect(buildStoreSignupDraft("fiscal", { ...draft.fields, logo: small }, { photoMissing: true }).photoDropped).toBe(false);
  });

  it("ignores broken, foreign or unexpected data", () => {
    expect(parseStoreSignupDraft("not json")).toBeNull();
    expect(parseStoreSignupDraft(JSON.stringify({ version: 2, step: "pix", fields: {} }))).toBeNull();
    expect(parseStoreSignupDraft(JSON.stringify({ version: 1, step: "payment", fields: {} }))).toBeNull();
    const draft = parseStoreSignupDraft(
      JSON.stringify({
        version: 1,
        step: "identity",
        fields: { tradeName: "Loja", password: "segredo123", pin: { latitude: "x" }, logo: "javascript:alert(1)" },
      }),
    )!;
    expect(draft.fields).not.toHaveProperty("password");
    expect(JSON.stringify(draft)).not.toContain("segredo123");
    expect(draft.fields.pin).toBeNull();
    expect(draft.fields.logo).toBeUndefined();
    expect(draft.fields.radius).toBe(EMPTY_STORE_SIGNUP.radius);
  });

  it("does not keep an untouched form", () => {
    expect(storeSignupDraftHasProgress(buildStoreSignupDraft("identity", EMPTY_STORE_SIGNUP))).toBe(false);
    expect(storeSignupDraftHasProgress(buildStoreSignupDraft("identity", { ...EMPTY_STORE_SIGNUP, tradeName: "L" }))).toBe(true);
    expect(storeSignupDraftHasProgress(buildStoreSignupDraft("document", EMPTY_STORE_SIGNUP))).toBe(true);
  });

  it("keeps one draft per account", () => {
    expect(storeSignupDraftKey(7)).not.toBe(storeSignupDraftKey(8));
  });

  it("checks each step as the form did, accepting a comma in the radius", () => {
    expect(storeSignupStepProblem("identity", EMPTY_STORE_SIGNUP)).toBe("Informe o nome fantasia, a razão social e o telefone.");
    expect(storeSignupStepProblem("document", { ...EMPTY_STORE_SIGNUP, taxId: "123" })).toBe("O CNPJ precisa ter 14 números.");
    expect(storeSignupStepProblem("document", { ...EMPTY_STORE_SIGNUP, taxKind: "cpf", taxId: "123.456.789-09" })).toBeNull();
    const delivery = { ...EMPTY_STORE_SIGNUP, deliveryFee: "0", radius: "2,5", prepMinutes: "30" };
    expect(storeSignupStepProblem("delivery", delivery)).toBeNull();
    expect(storeSignupStepProblem("delivery", { ...delivery, radius: "abc" })).not.toBeNull();
    expect(storeSignupStepProblem("photo", EMPTY_STORE_SIGNUP)).toBeNull();
  });
});
