import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import { storeInputProblems } from "../server/domain/store-ops";
import {
  completeCnpj,
  isValidCnpj,
  isValidCpf,
  taxIdKindOf,
  taxIdProblem,
} from "../shared/br-documents";
import { defaultOpeningHours, isValidClock, openingHoursProblem } from "../shared/pilot-ops";
import {
  APPROXIMATE_PIN_NOTICE,
  CEP_OFFLINE_MESSAGE,
  MAP_OFFLINE_MESSAGE,
  placeAddressOnMap,
} from "../lib/address-lookup";
import { EMPTY_STORE_SIGNUP, storeSignupStepProblem } from "../lib/store-signup-draft";
import { sellerStoreStatus } from "../lib/store-status";

const merchant = {
  id: 42,
  openId: "merchant-42",
  name: "Lojista Teste",
  email: "lojista@example.com",
  loginMethod: "test",
  role: "merchant" as const,
  lastSignedIn: new Date(),
};

describe("CNPJ and CPF check digits", () => {
  it("accepts valid numbers with or without punctuation", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
    expect(isValidCpf("123.456.789-09")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
  });

  it("refuses a wrong check digit, the wrong length and repeated digits", () => {
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false);
    expect(isValidCnpj("1122233300018")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCpf("123.456.789-00")).toBe(false);
    expect(isValidCpf("11111111111")).toBe(false);
  });

  it("explains the problem in Portuguese", () => {
    expect(taxIdProblem("cnpj", "123")).toBe("O CNPJ precisa ter 14 números.");
    expect(taxIdProblem("cnpj", "11.222.333/0001-80")).toBe("Esse CNPJ não é válido. Confira os números.");
    expect(taxIdProblem("cpf", "123.456.789-00")).toBe("Esse CPF não é válido. Confira os números.");
    expect(taxIdProblem("cnpj", "11.222.333/0001-81")).toBeNull();
  });

  it("completes a CNPJ base and infers the kind by length", () => {
    expect(completeCnpj("112223330001")).toBe("11222333000181");
    expect(isValidCnpj(completeCnpj("123456780007"))).toBe(true);
    expect(taxIdKindOf("11222333000181")).toBe("cnpj");
    expect(taxIdKindOf("12345678909")).toBe("cpf");
    expect(taxIdKindOf("123")).toBeNull();
  });

  it("stops the sign-up form on a wrong check digit", () => {
    expect(storeSignupStepProblem("document", { ...EMPTY_STORE_SIGNUP, taxId: "11.222.333/0001-80" })).toBe(
      "Esse CNPJ não é válido. Confira os números.",
    );
    expect(storeSignupStepProblem("document", { ...EMPTY_STORE_SIGNUP, taxId: "11.222.333/0001-81" })).toBeNull();
    const responsible = {
      ...EMPTY_STORE_SIGNUP,
      responsibleName: "Marina",
      responsiblePhone: "11912345678",
    };
    expect(storeSignupStepProblem("responsible", { ...responsible, responsibleTaxId: "123.456.789-00" })).toBe(
      "O CPF do responsável não é válido. Confira os números.",
    );
    expect(storeSignupStepProblem("responsible", { ...responsible, responsibleTaxId: "123.456.789-09" })).toBeNull();
  });
});

describe("opening hours", () => {
  it("accepts 00:00 to 23:59 only", () => {
    expect(isValidClock("00:00")).toBe(true);
    expect(isValidClock("9:30")).toBe(true);
    expect(isValidClock("23:59")).toBe(true);
    expect(isValidClock("25:00")).toBe(false);
    expect(isValidClock("24:00")).toBe(false);
    expect(isValidClock("12:60")).toBe(false);
    expect(isValidClock("1200")).toBe(false);
    expect(isValidClock("")).toBe(false);
  });

  it("names the day with a bad time and ignores closed days", () => {
    const hours = defaultOpeningHours();
    expect(openingHoursProblem(JSON.stringify(hours))).toBeNull();
    expect(openingHoursProblem(null)).toBeNull();
    expect(openingHoursProblem("")).toBeNull();
    expect(
      openingHoursProblem(JSON.stringify({ ...hours, "1": { open: "17:00", close: "25:00" } })),
    ).toBe("Confira o horário de segunda: use de 00:00 a 23:59.");
    expect(
      openingHoursProblem(JSON.stringify({ ...hours, "0": { open: "99:99", close: "", closed: true } })),
    ).toBeNull();
    expect(openingHoursProblem("not json")).not.toBeNull();
    expect(openingHoursProblem(JSON.stringify({ "8": { open: "10:00", close: "11:00" } }))).not.toBeNull();
  });
});

describe("server checks for the store form", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists each problem by field and skips fields left out", () => {
    expect(storeInputProblems({})).toEqual([]);
    expect(storeInputProblems({ taxId: "11222333000181", taxIdKind: "cnpj" })).toEqual([]);
    expect(storeInputProblems({ taxId: "11222333000180" }).map((item) => item.path)).toEqual(["taxId"]);
    expect(storeInputProblems({ taxId: "123" })[0]?.message).toBe(
      "Informe um CNPJ com 14 números ou um CPF com 11.",
    );
    expect(storeInputProblems({ responsibleTaxId: "12345678900" }).map((item) => item.path)).toEqual([
      "responsibleTaxId",
    ]);
  });

  it("refuses a store with a wrong CNPJ check digit", async () => {
    const createStore = vi.spyOn(db, "createStore").mockResolvedValue(77);
    const caller = appRouter.createCaller({ user: merchant } as any);
    await expect(
      caller.pediu.stores.create({
        name: "Coxinharia da Marina",
        deliveryFee: "0.00",
        taxId: "11222333000180",
        taxIdKind: "cnpj",
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("Esse CNPJ não é válido"),
    });
    expect(createStore).not.toHaveBeenCalled();
  });

  it("refuses opening hours past 23:59 and saves valid ones", async () => {
    const updated = vi.spyOn(db, "updateStoreForOwner").mockResolvedValue({ id: 77 } as any);
    const caller = appRouter.createCaller({ user: merchant } as any);
    const bad = JSON.stringify({ "1": { open: "17:00", close: "25:00", closed: false } });
    await expect(caller.pediu.stores.update({ openingHours: bad })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("Confira o horário de segunda"),
    });
    expect(updated).not.toHaveBeenCalled();

    const good = JSON.stringify({ "1": { open: "17:00", close: "23:30", closed: false } });
    await caller.pediu.stores.update({ openingHours: good });
    expect(updated).toHaveBeenCalledWith(42, expect.objectContaining({ openingHours: good }));
  });
});

describe("store status pill", () => {
  it("never shows a store under review as open", () => {
    expect(sellerStoreStatus({ approvalStatus: "pending", isOpen: 1 })).toEqual({
      label: "Em análise",
      tone: "accent",
      canToggle: false,
    });
    expect(sellerStoreStatus({ approvalStatus: "rejected", isOpen: 1 }).canToggle).toBe(false);
    expect(sellerStoreStatus({ approvalStatus: "approved", isOpen: 1 }).label).toBe("Aberta");
    expect(sellerStoreStatus({ approvalStatus: "approved", isOpen: 0 }).label).toBe("Fechada");
    expect(sellerStoreStatus({ approvalStatus: "approved", isOpen: 1, paused: true }).label).toBe("Pausada");
  });
});

describe("Ver no mapa", () => {
  afterEach(() => vi.unstubAllGlobals());

  const brasilApi = {
    ok: true,
    json: async () => ({
      street: "Avenida Paulista",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "SP",
      location: { coordinates: { latitude: -23.5614, longitude: -46.6559 } },
    }),
  };

  it("falls back to the CEP pin and says so when the map service fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("brasilapi")) return brasilApi;
        throw new TypeError("Failed to fetch");
      }),
    );
    const result = await placeAddressOnMap({ cep: "01310-100", number: "1000" });
    expect(result).toMatchObject({
      ok: true,
      placed: { pin: { latitude: -23.5614, longitude: -46.6559 }, notice: APPROXIMATE_PIN_NOTICE },
    });
  });

  it("explains a network failure instead of blaming the address", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    expect(await placeAddressOnMap({ cep: "01310100", number: "1000" })).toEqual({
      ok: false,
      message: CEP_OFFLINE_MESSAGE,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("brasilapi")) return { ok: false, json: async () => ({}) };
        if (url.includes("viacep"))
          return { ok: true, json: async () => ({ logradouro: "Avenida Paulista", localidade: "São Paulo", uf: "SP" }) };
        return { ok: false, status: 503, json: async () => [] };
      }),
    );
    expect(await placeAddressOnMap({ cep: "01310100", number: "1000" })).toEqual({
      ok: false,
      message: MAP_OFFLINE_MESSAGE,
    });
  });
});
