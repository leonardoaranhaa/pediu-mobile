import { describe, expect, it } from "vitest";
import { missingCourierDocuments, missingDocumentsHint } from "../lib/courier-documents";

const complete = {
  vehicleType: "moto" as const,
  phone: "11976543210",
  vehiclePlate: "RAF2C26",
  documentNumber: "12345678901",
  documentPhoto: "data:image/jpeg;base64,a",
  vehiclePhoto: "data:image/jpeg;base64,b",
  selfiePhoto: "data:image/jpeg;base64,c",
  pixKey: "rafael@example.test",
  workArea: "Bela Vista",
  workHours: "Seg a sáb, 11h às 23h",
};

describe("courier documents hint", () => {
  it("names only the plate when the plate is all that is missing", () => {
    // Found in the UI journey: the old fixed hint listed five items and never the plate.
    const missing = missingCourierDocuments({ ...complete, vehiclePlate: " " });
    expect(missing).toEqual(["a placa"]);
    expect(missingDocumentsHint(missing)).toBe("Falta a placa.");
  });

  it("does not ask a cyclist for a plate", () => {
    expect(missingCourierDocuments({ ...complete, vehicleType: "bike", vehiclePlate: "" })).toEqual([]);
  });

  it("lists several gaps in form order", () => {
    const missing = missingCourierDocuments({ ...complete, documentNumber: "", selfiePhoto: undefined, workHours: "" });
    expect(missingDocumentsHint(missing)).toBe("Faltam a CNH, o horário e as fotos.");
  });

  it("names the phone, which the send button also requires", () => {
    // Found in the UI journey: the button stayed disabled with no hint about the phone.
    expect(missingDocumentsHint(missingCourierDocuments({ ...complete, phone: "" }))).toBe("Falta o telefone.");
  });

  it("is empty when everything is filled", () => {
    expect(missingDocumentsHint(missingCourierDocuments(complete))).toBe("");
  });
});
