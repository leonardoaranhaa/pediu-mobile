import { describe, expect, it, vi } from "vitest";
import {
  brDateInput,
  categoryFitsVehicle,
  courierIdentityAlerts,
  courierIdentityProblems,
  courierOnlineBlock,
  isValidCnhNumber,
  isValidRenavam,
  missingChecklistItems,
  parseBrDate,
  plateLookupAlerts,
  plateLookupSummary,
  readPlateLookup,
  todayInBrazil,
  yearsBetween,
} from "../shared/courier-checks";
import { courierRegistrationProblem } from "../server/domain/courier-registration";
import { lookupPlate, parsePlateLookup } from "../server/plate-lookup";
import { courierDuplicateFields } from "../server/db";

const today = "2026-12-20";

const valid = {
  vehicleType: "moto" as const,
  cpf: "52998224725",
  birthDate: "1995-05-10",
  documentNumber: "12345678900",
  cnhCategory: "A",
  cnhExpiresAt: "2030-01-01",
  cnhFirstLicenseAt: "2015-01-01",
  cnhEar: true,
  motoCategoryTwoYears: true,
  renavam: "01234567897",
  vehicleLicenseYear: 2026,
  vehicleOwnerName: null,
};

describe("document numbers", () => {
  it("checks the CNH check digits", () => {
    expect(isValidCnhNumber("12345678900")).toBe(true);
    // The approved sign-up in the screenshot had this number: the check digits do not match.
    expect(isValidCnhNumber("54562315253")).toBe(false);
    expect(isValidCnhNumber("11111111111")).toBe(false);
    expect(isValidCnhNumber("1234567890")).toBe(false);
  });

  it("checks the RENAVAM check digit, old 9-digit ones included", () => {
    expect(isValidRenavam("01234567897")).toBe(true);
    expect(isValidRenavam("123456789")).toBe(isValidRenavam("00123456789"));
    expect(isValidRenavam("01234567890")).toBe(false);
    expect(isValidRenavam("00000000000")).toBe(false);
  });

  it("reads a typed date and refuses one that does not exist", () => {
    expect(brDateInput("31122027")).toBe("31/12/2027");
    expect(parseBrDate("31/12/2027")).toBe("2027-12-31");
    expect(parseBrDate("31/02/2027")).toBeNull();
    expect(parseBrDate("2027-12-31")).toBeNull();
  });

  it("counts whole years", () => {
    expect(yearsBetween("2004-12-21", today)).toBe(21);
    expect(yearsBetween("2004-12-20", today)).toBe(22);
  });

  it("uses the day in Brazil, not in UTC", () => {
    expect(todayInBrazil(new Date("2026-12-21T02:00:00Z"))).toBe("2026-12-20");
  });
});

describe("courier identity rules", () => {
  it("accepts a complete, valid sign-up", () => {
    expect(courierIdentityProblems(valid, today)).toEqual([]);
  });

  it("refuses an expired CNH, the wrong category and someone under 18", () => {
    expect(courierIdentityProblems({ ...valid, cnhExpiresAt: "2026-12-19" }, today)).toContain(
      "A CNH está vencida. Renove antes de se cadastrar.",
    );
    expect(courierIdentityProblems({ ...valid, cnhCategory: "B" }, today)[0]).toContain("categoria A");
    expect(courierIdentityProblems({ ...valid, birthDate: "2010-01-01" }, today)[0]).toContain("18 anos");
  });

  it("applies the motofrete rule of 2 years with the A category", () => {
    const problems = courierIdentityProblems({ ...valid, cnhFirstLicenseAt: "2025-06-01" }, today);
    expect(problems).toContain("A lei do motofrete pede pelo menos 2 anos de habilitação na categoria A.");
    expect(courierIdentityProblems({ ...valid, motoCategoryTwoYears: false }, today)).toContain(
      "Confirme que tem a categoria A há 2 anos ou mais.",
    );
    // A car does not fall under the motofrete law.
    expect(
      courierIdentityProblems(
        { ...valid, vehicleType: "car", cnhCategory: "B", cnhFirstLicenseAt: "2025-06-01", motoCategoryTwoYears: false },
        today,
      ),
    ).toEqual([]);
  });

  it("refuses a licensing older than last year", () => {
    expect(courierIdentityProblems({ ...valid, vehicleLicenseYear: 2024 }, today)[0]).toContain("licenciamento");
    expect(courierIdentityProblems({ ...valid, vehicleLicenseYear: 2025 }, today)).toEqual([]);
  });

  it("does not ask a cyclist for RENAVAM or licensing", () => {
    expect(
      courierIdentityProblems(
        { ...valid, vehicleType: "bike", renavam: null, vehicleLicenseYear: null, motoCategoryTwoYears: null },
        today,
      ),
    ).toEqual([]);
  });

  it("raises the points the team should look at", () => {
    const alerts = courierIdentityAlerts(
      {
        ...valid,
        birthDate: "2006-06-01",
        cnhEar: false,
        vehicleOwnerName: "Maria Souza",
        vehicleLicenseYear: 2025,
        cnhExpiresAt: "2027-01-10",
      },
      today,
    ).map((alert) => alert.text);
    expect(alerts.some((text) => text.includes("21 anos"))).toBe(true);
    expect(alerts.some((text) => text.includes("EAR"))).toBe(true);
    expect(alerts.some((text) => text.includes("Maria Souza"))).toBe(true);
    expect(alerts.some((text) => text.includes("2025"))).toBe(true);
    expect(alerts.some((text) => text.includes("10/01/2027"))).toBe(true);
  });

  it("matches the category to the vehicle", () => {
    expect(categoryFitsVehicle("AB", "moto")).toBe(true);
    expect(categoryFitsVehicle("B", "moto")).toBe(false);
    expect(categoryFitsVehicle("A", "car")).toBe(false);
    expect(categoryFitsVehicle("D", "car")).toBe(true);
  });
});

describe("server-side sign-up check", () => {
  const photos = {
    documentPhoto: "a",
    vehiclePhoto: "b",
    selfiePhoto: "c",
    vehicleDocumentPhoto: "d",
    vehiclePlate: "ABC1D23",
  };

  it("needs every photo, the vehicle document included", () => {
    expect(courierRegistrationProblem({ ...valid, ...photos }, today)).toBeNull();
    expect(courierRegistrationProblem({ ...valid, ...photos, vehicleDocumentPhoto: null }, today)).toContain("CRLV");
    expect(courierRegistrationProblem({ ...valid, ...photos, selfiePhoto: null }, today)).toContain("selfie");
    expect(courierRegistrationProblem({ ...valid, ...photos, vehiclePlate: "XX" }, today)).toContain("placa");
  });
});

describe("going online", () => {
  it("stops a courier whose CNH expired", () => {
    expect(courierOnlineBlock({ status: "approved", cpf: "1", cnhExpiresAt: "2026-12-19" }, today)).toContain("venceu");
    expect(courierOnlineBlock({ status: "approved", cpf: "1", cnhExpiresAt: "2027-12-19" }, today)).toBeNull();
  });

  it("lets a courier approved before the new checks deliver until the deadline", () => {
    expect(courierOnlineBlock({ status: "approved", cpf: null }, "2027-01-31")).toBeNull();
    expect(courierOnlineBlock({ status: "approved", cpf: null }, "2027-02-01")).toContain("prazo");
  });
});

describe("admin checklist", () => {
  it("needs every item, without the vehicle document for a bicycle", () => {
    expect(missingChecklistItems("moto", ["cnh_photo"])).toHaveLength(5);
    expect(missingChecklistItems("bike", ["cnh_photo", "cnh_data", "face", "vehicle_photo", "qr_code"])).toEqual([]);
  });

  it("flags documents another courier account already uses", () => {
    const me = { id: 1, cpf: "52998224725", documentNumber: "12345678900", vehiclePlate: "ABC1D23", renavam: null };
    const others = [
      me,
      { id: 2, cpf: "52998224725", documentNumber: "99999999999", vehiclePlate: "ABC1D23", renavam: null },
    ];
    expect(courierDuplicateFields(me, others)).toEqual(["CPF", "placa"]);
    expect(courierDuplicateFields(me, [me])).toEqual([]);
  });
});

describe("plate lookup", () => {
  it("does nothing without a key", async () => {
    const fetchImpl = vi.fn();
    expect(await lookupPlate("ABC1D23", { apiKey: "", fetchImpl: fetchImpl as any })).toEqual({
      status: "not_configured",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends only the plate, with the key in the header", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      status: 201,
      json: async () => ({
        id: "lkp_1",
        result: "found",
        vehicle: {
          brand: "HONDA",
          model: "CG 160",
          color: "VERMELHA",
          model_year: 2022,
          theft: true,
          restrictions: { lien: false, administrative: false, judicial: true },
        },
      }),
    });
    const result = await lookupPlate("ABC1D23", { apiKey: "cdp_test_x", fetchImpl });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://consultadeplaca.net/api/v1/lookups");
    expect(init.headers.Authorization).toBe("Bearer cdp_test_x");
    expect(init.headers["Idempotency-Key"]).toBeTruthy();
    expect(JSON.parse(init.body)).toEqual({ plate: "ABC1D23" });
    expect(result).toMatchObject({ status: "found", brand: "HONDA", model: "CG 160", theft: true, judicial: true });
    const alerts = plateLookupAlerts(readPlateLookup(JSON.stringify(result))).map((alert) => alert.text);
    expect(alerts.join(" ")).toContain("roubo");
    expect(plateLookupSummary(readPlateLookup(JSON.stringify(result)))).toContain("HONDA · CG 160 · VERMELHA · 2022");
  });

  it("reads a plate with no record and a service failure without throwing", async () => {
    expect(parsePlateLookup("ABC1D23", { id: "lkp_2", result: "not_found", vehicle: null })).toEqual({
      status: "not_found",
      plate: "ABC1D23",
      lookupId: "lkp_2",
    });
    const failing = vi.fn().mockResolvedValue({
      status: 503,
      json: async () => ({ code: "service_unavailable", detail: "Fora do ar" }),
    });
    expect(await lookupPlate("ABC1D23", { apiKey: "k", fetchImpl: failing })).toMatchObject({
      status: "failed",
      code: "service_unavailable",
    });
    const broken = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await lookupPlate("ABC1D23", { apiKey: "k", fetchImpl: broken })).toMatchObject({
      status: "failed",
      code: "network_error",
    });
  });
});
