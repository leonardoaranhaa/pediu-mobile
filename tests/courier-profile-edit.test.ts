import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import {
  VEHICLE_REVIEW_REASON,
  planCourierProfileEdit,
  type CourierProfileNow,
} from "../server/domain/courier-profile";

const approved: CourierProfileNow = {
  status: "approved",
  availability: "available",
  vehicleType: "moto",
  vehiclePlate: "ABC1D23",
};
const photo = "data:image/jpeg;base64,bW90bw==";

describe("courier profile edit rules", () => {
  it("saves PIX, area, hours and phone at once and keeps the approval", () => {
    // Found by QA (R2-08): an approved courier could not change any of these.
    const plan = planCourierProfileEdit(approved, {
      pixKey: "kelvin@pix.test",
      workArea: "Centro e Bela Vista",
      workHours: "Seg a sáb, 18h às 23h",
      phone: "11976543210",
    });
    expect(plan).toEqual({
      ok: true,
      reReview: false,
      values: {
        pixKey: "kelvin@pix.test",
        workArea: "Centro e Bela Vista",
        workHours: "Seg a sáb, 18h às 23h",
        phone: "11976543210",
      },
    });
  });

  it("treats the same plate typed in lowercase as no vehicle change", () => {
    const plan = planCourierProfileEdit(approved, { vehicleType: "moto", vehiclePlate: "abc-1d23" });
    expect(plan).toMatchObject({ ok: true, reReview: false, values: {} });
  });

  it("sends a new vehicle back to review, offline, with the reason shown to the courier", () => {
    const plan = planCourierProfileEdit(
      { ...approved, availability: "available" },
      { vehicleType: "car", vehiclePlate: "xyz9a87", vehiclePhoto: photo },
    );
    expect(plan).toEqual({
      ok: true,
      reReview: true,
      values: {
        vehicleType: "car",
        vehiclePlate: "XYZ9A87",
        vehiclePhoto: photo,
        status: "pending",
        approvedAt: null,
        statusReason: VEHICLE_REVIEW_REASON,
        availability: "offline",
      },
    });
  });

  it("asks for a photo of the new vehicle", () => {
    expect(planCourierProfileEdit(approved, { vehicleType: "car", vehiclePlate: "XYZ9A87" })).toEqual({
      ok: false,
      message: "Envie uma foto do novo veículo para a análise.",
    });
  });

  it("refuses a plate outside the Brazilian formats and a motor vehicle without plate", () => {
    expect(
      planCourierProfileEdit(approved, { vehiclePlate: "12AB", vehiclePhoto: photo }),
    ).toMatchObject({ ok: false, message: expect.stringMatching(/ABC1D23/) });
    expect(
      planCourierProfileEdit({ ...approved, vehicleType: "bike", vehiclePlate: null }, {
        vehicleType: "moto",
        vehiclePhoto: photo,
      }),
    ).toEqual({ ok: false, message: "Informe a placa do veículo." });
  });

  it("drops the plate when switching to a bicycle", () => {
    const plan = planCourierProfileEdit(approved, { vehicleType: "bike", vehiclePhoto: photo });
    expect(plan).toMatchObject({ ok: true, reReview: true, values: { vehicleType: "bike", vehiclePlate: null } });
  });

  it("does not swap vehicles in the middle of a delivery", () => {
    expect(
      planCourierProfileEdit({ ...approved, availability: "busy" }, {
        vehicleType: "car",
        vehiclePlate: "XYZ9A87",
        vehiclePhoto: photo,
      }),
    ).toEqual({ ok: false, message: "Termine a corrida em andamento antes de trocar o veículo." });
  });

  it("never lifts a suspension through an edit", () => {
    const plan = planCourierProfileEdit(
      { ...approved, status: "suspended", availability: "offline" },
      { vehicleType: "car", vehiclePlate: "XYZ9A87", vehiclePhoto: photo },
    );
    expect(plan.ok && plan.values.status).toBeUndefined();
  });
});

const user = {
  id: 42,
  openId: "courier-42",
  name: "Entregador Teste",
  email: "courier@example.com",
  loginMethod: "test",
  role: "courier" as const,
  themePreference: "classic" as const,
  lastSignedIn: new Date(),
};

describe("pediu.courier.profile.update", () => {
  afterEach(() => vi.restoreAllMocks());

  it("passes the courier's own edit to the database", async () => {
    const update = vi
      .spyOn(db, "updateCourierProfileDetails")
      .mockResolvedValue({ status: "approved" } as never);
    const caller = appRouter.createCaller({ user } as any);
    await caller.pediu.courier.profile.update({ pixKey: " kelvin@pix.test ", workHours: "Noites" });
    expect(update).toHaveBeenCalledWith(42, { pixKey: "kelvin@pix.test", workHours: "Noites" });
  });

  it("refuses fields the courier cannot set and a vehicle photo that is not an image", async () => {
    const update = vi.spyOn(db, "updateCourierProfileDetails");
    const caller = appRouter.createCaller({ user } as any);
    await expect(
      caller.pediu.courier.profile.update({ status: "approved" } as never),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller.pediu.courier.profile.update({ vehiclePhoto: "https://example.test/foto.jpg" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(update).not.toHaveBeenCalled();
  });

  it("is not open to an anonymous caller", async () => {
    const caller = appRouter.createCaller({ user: null } as any);
    await expect(caller.pediu.courier.profile.update({ pixKey: "abc@pix" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});
