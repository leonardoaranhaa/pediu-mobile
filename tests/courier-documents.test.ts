import { describe, expect, it } from "vitest";
import {
  cnhInput,
  cnhInputNotice,
  isValidPlate,
  missingCourierDocuments,
  missingDocumentsHint,
  plateInput,
} from "../lib/courier-documents";
import { photoFileProblem } from "../lib/photo-size";

const complete = {
  vehicleType: "moto" as const,
  phone: "11976543210",
  vehiclePlate: "RAF2C26",
  documentNumber: "12345678901",
  documentPhoto: "data:image/jpeg;base64,a",
  vehiclePhoto: "data:image/jpeg;base64,b",
  selfiePhoto: "data:image/jpeg;base64,c",
  vehicleDocumentPhoto: "data:image/jpeg;base64,d",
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

describe("courier documents typing (R2-97, R2-99)", () => {
  it("keeps only the 11 digits of the CNH", () => {
    expect(cnhInput("1234abc5678")).toBe("12345678");
    expect(cnhInput("123.456.789-01 99")).toBe("12345678901");
  });

  it("asks for the whole CNH number", () => {
    const missing = missingCourierDocuments({ ...complete, documentNumber: "12345678" });
    expect(missing).toEqual(["a CNH com 11 números"]);
  });

  it("writes the plate in capitals and checks the format", () => {
    expect(plateInput("abc-1d23")).toBe("ABC1D23");
    expect(isValidPlate("abc1d23")).toBe(true);
    expect(isValidPlate("ABC1234")).toBe(true);
    expect(isValidPlate("AB12345")).toBe(false);
    expect(missingCourierDocuments({ ...complete, vehiclePlate: "AB1" })).toEqual(["a placa no formato ABC1D23"]);
  });

  it("agrees the verb with a plural item", () => {
    expect(missingDocumentsHint(["as fotos"])).toBe("Faltam as fotos.");
    expect(missingDocumentsHint(["a placa"])).toBe("Falta a placa.");
  });
});

describe("picked file that is not a photo (R2-98)", () => {
  it("explains instead of failing", () => {
    expect(photoFileProblem("image/png")).toBeNull();
    expect(photoFileProblem("text/plain")).toMatch(/não é uma foto/);
    expect(photoFileProblem("")).toMatch(/JPG ou PNG/);
  });
});

describe("courier copy (R3-05)", () => {
  it("says so when a 12th CNH digit is left out, instead of cutting it in silence", () => {
    expect(cnhInputNotice("12345678901")).toBe("");
    expect(cnhInputNotice("123456789012")).toMatch(/11 números/);
    expect(cnhInputNotice("12a")).toMatch(/só números/);
  });
});
