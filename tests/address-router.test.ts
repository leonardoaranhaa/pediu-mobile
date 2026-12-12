import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";

const customer = {
  id: 10,
  openId: "customer-10",
  name: "Cliente Teste",
  email: "cliente@test.local",
  loginMethod: "test",
  role: "user" as const,
  lastSignedIn: new Date(),
};

const address = {
  id: 7,
  userId: 10,
  label: "Casa",
  recipientName: "Cliente Teste",
  street: "Rua das Flores",
  number: "100",
  complement: null,
  neighborhood: "Centro",
  city: "São Paulo",
  state: "SP",
  postalCode: "01001000",
  latitude: null,
  longitude: null,
  isDefault: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const addressInput = {
  label: "Casa",
  recipientName: "Cliente Teste",
  street: "Rua das Flores",
  number: "100",
  neighborhood: "Centro",
  city: "São Paulo",
  state: "sp",
  postalCode: "01001000",
  latitude: "-23.5505200",
  longitude: "-46.6333080",
  isDefault: true,
};

describe("Pediu customer address contract", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists addresses for the authenticated customer", async () => {
    const list = vi.spyOn(db, "listCustomerAddresses").mockResolvedValue([address] as any);
    const caller = appRouter.createCaller({ user: customer } as any);

    const result = await caller.pediu.addresses.list();

    expect(result).toEqual([address]);
    expect(list).toHaveBeenCalledWith(customer.id);
  });

  it("normalizes and forwards a new address to the authenticated user", async () => {
    const create = vi.spyOn(db, "createCustomerAddress").mockResolvedValue(address.id);
    const caller = appRouter.createCaller({ user: customer } as any);

    const result = await caller.pediu.addresses.create(addressInput);

    expect(result).toBe(address.id);
    expect(create).toHaveBeenCalledWith(customer.id, expect.objectContaining({
      state: "SP",
      latitude: "-23.5505200",
      longitude: "-46.6333080",
      isDefault: true,
    }));
  });

  it("rejects a delivery address without a map point", async () => {
    const caller = appRouter.createCaller({ user: customer } as any);
    const { latitude: _lat, longitude: _lng, ...withoutPoint } = addressInput;

    await expect(caller.pediu.addresses.create(withoutPoint as typeof addressInput)).rejects.toThrow();
  });

  it("refuses a point from another state, like the previous address's (QA R3-24)", async () => {
    const create = vi.spyOn(db, "createCustomerAddress").mockResolvedValue(address.id);
    const caller = appRouter.createCaller({ user: customer } as any);

    await expect(
      caller.pediu.addresses.create({ ...addressInput, latitude: "-22.9043", longitude: "-43.1771" }),
    ).rejects.toThrow(/não fica em SP/);
    expect(create).not.toHaveBeenCalled();
  });

  it("asks for the point again when an edit changes the address without one (QA R3-24)", async () => {
    const update = vi.spyOn(db, "updateCustomerAddress").mockResolvedValue();
    const caller = appRouter.createCaller({ user: customer } as any);

    await expect(
      caller.pediu.addresses.update({ addressId: address.id, data: { postalCode: "20040020" } }),
    ).rejects.toThrow(/ponto deste endereço/);
    await expect(
      caller.pediu.addresses.update({
        addressId: address.id,
        data: { state: "RJ", latitude: "-23.55052", longitude: "-46.633308" },
      }),
    ).rejects.toThrow(/não fica em RJ/);
    expect(update).not.toHaveBeenCalled();

    await caller.pediu.addresses.update({ addressId: address.id, data: { label: "Trabalho" } });
    expect(update).toHaveBeenCalledWith(customer.id, address.id, { label: "Trabalho" });
  });

  it("rejects address reads without an authenticated session", async () => {
    const caller = appRouter.createCaller({ user: null } as any);

    await expect(caller.pediu.addresses.list()).rejects.toThrow(/Please login|autentic/i);
  });

  it("passes the address id to the authenticated mutation", async () => {
    const setDefault = vi.spyOn(db, "setDefaultCustomerAddress").mockResolvedValue();
    const caller = appRouter.createCaller({ user: customer } as any);

    await caller.pediu.addresses.setDefault({ addressId: address.id });

    expect(setDefault).toHaveBeenCalledWith(customer.id, address.id);
  });
});
