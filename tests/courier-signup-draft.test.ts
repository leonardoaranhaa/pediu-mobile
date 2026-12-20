import { describe, expect, it } from "vitest";
import {
  EMPTY_COURIER_SIGNUP,
  buildCourierSignupDraft,
  courierSignupDraftHasProgress,
  courierSignupDraftKey,
  courierSignupPhotoNotice,
  parseCourierSignupDraft,
} from "../lib/courier-signup-draft";

const typed = {
  ...EMPTY_COURIER_SIGNUP,
  vehicleType: "moto" as const,
  phone: "11976543210",
  documentNumber: "12345678901",
  vehiclePlate: "ABC1D23",
  pixKey: "kelvin@pix.test",
  workArea: "Bela Vista",
  workHours: "Seg a sex, 11h às 23h",
  cpf: "52998224725",
  birthDate: "10/05/1995",
  cnhCategory: "AB",
  renavam: "01234567897",
};

describe("courier sign-up draft", () => {
  it("brings the typed answers back after the app closes", () => {
    // Found by QA (R2-09): closing the app wiped the courier sign-up.
    const stored = JSON.stringify(
      buildCourierSignupDraft(typed, { photosPicked: ["document"], now: new Date("2026-12-01T10:00:00Z") }),
    );
    expect(parseCourierSignupDraft(stored)).toEqual({
      version: 1,
      fields: typed,
      photosToRepeat: ["document"],
      savedAt: "2026-12-01T10:00:00.000Z",
    });
  });

  it("never keeps a document photo on the phone", () => {
    const stored = JSON.stringify(
      buildCourierSignupDraft(typed, { photosPicked: ["document", "vehicle", "selfie"] }),
    );
    expect(stored).not.toMatch(/data:image/);
    const planted = JSON.stringify({
      version: 1,
      fields: { ...typed, documentPhoto: "data:image/jpeg;base64,AAAA" },
      photosToRepeat: ["selfie", "passport"],
    });
    const parsed = parseCourierSignupDraft(planted);
    expect(parsed?.fields).toEqual(typed);
    expect(parsed?.photosToRepeat).toEqual(["selfie"]);
  });

  it("ignores broken or foreign drafts", () => {
    expect(parseCourierSignupDraft(null)).toBeNull();
    expect(parseCourierSignupDraft("{oops")).toBeNull();
    expect(parseCourierSignupDraft(JSON.stringify({ version: 2, fields: typed }))).toBeNull();
    expect(parseCourierSignupDraft(JSON.stringify({ version: 1, fields: { vehicleType: "jet" } }))?.fields).toEqual(
      EMPTY_COURIER_SIGNUP,
    );
  });

  it("does not count the account phone alone as progress", () => {
    const onlyPhone = { fields: { ...EMPTY_COURIER_SIGNUP, phone: "11976543210" } };
    expect(courierSignupDraftHasProgress(onlyPhone, "11976543210")).toBe(false);
    expect(courierSignupDraftHasProgress(onlyPhone, "")).toBe(true);
    expect(courierSignupDraftHasProgress({ fields: EMPTY_COURIER_SIGNUP, photosToRepeat: ["selfie"] })).toBe(true);
    expect(courierSignupDraftHasProgress({ fields: { ...EMPTY_COURIER_SIGNUP, vehicleType: "car" } })).toBe(true);
  });

  it("keeps one draft per account", () => {
    expect(courierSignupDraftKey(7)).not.toBe(courierSignupDraftKey(8));
  });

  it("asks again only for the photos that were picked", () => {
    expect(courierSignupPhotoNotice([])).toBeNull();
    expect(courierSignupPhotoNotice(["selfie", "document"])).toBe(
      "Por segurança, as fotos dos documentos não ficam guardadas no celular. Escolha de novo a foto da CNH e a sua selfie.",
    );
  });
});
