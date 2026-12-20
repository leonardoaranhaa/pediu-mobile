import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";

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

const profile = {
  id: 11,
  userId: 42,
  status: "pending" as const,
  vehicleType: "moto" as const,
  vehiclePlate: "ABC1D23",
  phone: "11999999999",
  availability: "offline" as const,
  locationConsentAt: null,
  approvedAt: null,
  statusReason: null,
  documentNumber: null,
  documentPhoto: null,
  vehiclePhoto: null,
  selfiePhoto: null,
  lastLatitude: null,
  lastLongitude: null,
  lastLocationAt: null,
  pixKey: null,
  workArea: null,
  workHours: null,
  cpf: null,
  birthDate: null,
  cnhCategory: null,
  cnhExpiresAt: null,
  cnhFirstLicenseAt: null,
  cnhEar: null,
  motoCategoryTwoYears: null,
  renavam: null,
  vehicleLicenseYear: null,
  vehicleOwnerName: null,
  vehicleDocumentPhoto: null,
  plateLookup: null,
  plateLookupAt: null,
  reviewChecklist: null,
  correctionRequestedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const thisYear = new Date().getFullYear();

/** A full, valid sign-up: valid CPF, CNH and RENAVAM, CNH in date, A for 10+ years. */
const signup = {
  vehicleType: "moto" as const,
  vehiclePlate: "ABC1D23",
  phone: "11999999999",
  documentNumber: "12345678900",
  documentPhoto: "data:image/jpeg;base64,cnh",
  vehiclePhoto: "data:image/jpeg;base64,moto",
  selfiePhoto: "data:image/jpeg;base64,selfie",
  vehicleDocumentPhoto: "data:image/jpeg;base64,crlv",
  cpf: "52998224725",
  birthDate: "1995-05-10",
  cnhCategory: "A" as const,
  cnhExpiresAt: `${thisYear + 4}-01-01`,
  cnhFirstLicenseAt: "2015-01-01",
  cnhEar: true,
  motoCategoryTwoYears: true,
  renavam: "01234567897",
  vehicleLicenseYear: thisYear,
};

const checkedProfile = {
  ...profile,
  ...signup,
  vehicleOwnerName: null,
};

describe("Pediu courier flow", () => {
  afterEach(() => vi.restoreAllMocks());

  it("creates a courier application for the authenticated account", async () => {
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["courier"]);
    const apply = vi.spyOn(db, "upsertCourierProfile").mockResolvedValue(checkedProfile);
    const saveLookup = vi.spyOn(db, "saveCourierPlateLookup").mockResolvedValue(checkedProfile);
    const caller = appRouter.createCaller({ user } as any);

    const result = await caller.pediu.courier.profile.register(signup);

    expect(result.status).toBe("pending");
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 42,
        vehicleType: "moto",
        vehiclePlate: "ABC1D23",
        cpf: "52998224725",
        renavam: "01234567897",
        vehicleOwnerName: null,
      }),
    );
    // No key on the server: the lookup is recorded as off and nothing is sent.
    expect(saveLookup).toHaveBeenCalledWith(11, JSON.stringify({ status: "not_configured" }));
  });

  it("refuses a sign-up whose CNH number, CPF or dates do not check out", async () => {
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["courier"]);
    const apply = vi.spyOn(db, "upsertCourierProfile").mockResolvedValue(checkedProfile);
    const caller = appRouter.createCaller({ user } as any);

    await expect(
      caller.pediu.courier.profile.register({ ...signup, documentNumber: "54562315253" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("CNH") });
    await expect(
      caller.pediu.courier.profile.register({ ...signup, cpf: "11111111111" }),
    ).rejects.toMatchObject({ message: expect.stringContaining("CPF") });
    await expect(
      caller.pediu.courier.profile.register({ ...signup, cnhExpiresAt: "2020-01-01" }),
    ).rejects.toMatchObject({ message: expect.stringContaining("vencida") });
    await expect(
      caller.pediu.courier.profile.register({ ...signup, cnhCategory: "B" }),
    ).rejects.toMatchObject({ message: expect.stringContaining("categoria A") });
    await expect(
      caller.pediu.courier.profile.register({ ...signup, vehicleDocumentPhoto: undefined }),
    ).rejects.toMatchObject({ message: expect.stringContaining("documento do veículo") });
    expect(apply).not.toHaveBeenCalled();
  });

  it("refuses a customer account that tries to become a courier", async () => {
    vi.spyOn(db, "listAccountRoles").mockResolvedValue(["customer"]);
    const caller = appRouter.createCaller({
      user: { ...user, role: "user" },
    } as any);
    await expect(
      caller.pediu.courier.profile.register({
        vehicleType: "moto",
        phone: "11999999999",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("does not expose courier onboarding to an anonymous caller", async () => {
    const caller = appRouter.createCaller({ user: null } as any);
    await expect(
      caller.pediu.courier.profile.register({
        vehicleType: "bike",
        phone: "11999999999",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("links only an approved courier through the authenticated store owner", async () => {
    const link = vi.spyOn(db, "linkCourierToStore").mockResolvedValue({
      id: 7,
      storeId: 9,
      courierUserId: 42,
      status: "active",
      invitedBy: 77,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const caller = appRouter.createCaller({
      user: { ...user, id: 77, role: "merchant" },
    } as any);

    const result = await caller.pediu.stores.linkCourier({ courierUserId: 42 });

    expect(result.status).toBe("active");
    expect(link).toHaveBeenCalledWith(77, 42);
  });

  it("audits administrative approval after the courier profile changes successfully", async () => {
    // Approval needs the documents, valid data and the whole checklist.
    vi.spyOn(db, "getCourierProfileById").mockResolvedValue(checkedProfile);
    const review = vi.spyOn(db, "reviewCourierProfile").mockResolvedValue({
      ...checkedProfile,
      status: "approved",
      approvedAt: new Date(),
    });
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(99);
    const caller = appRouter.createCaller({
      user: { ...user, id: 1, role: "admin" },
    } as any);
    const checklist = ["cnh_photo", "cnh_data", "face", "vehicle_document", "vehicle_photo", "qr_code"];

    await expect(
      caller.admin.courierReview({ profileId: 11, status: "approved", checklist: checklist.slice(1) }),
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringContaining("conferência") });
    expect(review).not.toHaveBeenCalled();

    const result = await caller.admin.courierReview({ profileId: 11, status: "approved", checklist });

    expect(result.status).toBe("approved");
    expect(review).toHaveBeenCalledWith(11, "approved", undefined, { checklist, correction: false });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 1,
        action: "courier_approved",
        entityType: "courier_profile",
        entityId: 11,
      }),
    );
  });

  it("asks the courier for a correction instead of a flat refusal", async () => {
    vi.spyOn(db, "getCourierProfileById").mockResolvedValue(checkedProfile);
    const review = vi.spyOn(db, "reviewCourierProfile").mockResolvedValue({ ...checkedProfile, status: "rejected" });
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(99);
    const caller = appRouter.createCaller({ user: { ...user, id: 1, role: "admin" } } as any);

    await caller.admin.courierReview({
      profileId: 11,
      status: "rejected",
      reason: "A foto da CNH está cortada.",
      correction: true,
    });
    expect(review).toHaveBeenCalledWith(11, "rejected", "A foto da CNH está cortada.", {
      checklist: undefined,
      correction: true,
    });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "courier_correction_requested" }));
  });

  it("returns the next eligible offer after a courier rejects one", async () => {
    const respond = vi.spyOn(db, "respondToDeliveryOffer").mockResolvedValue({
      offer: { id: 31, status: "rejected" } as any,
      reoffer: { id: 32, status: "pending", courierUserId: 43 } as any,
    });
    const caller = appRouter.createCaller({ user } as any);

    const result = await caller.pediu.courier.rejectOffer({ offerId: 31 });

    expect(result.reoffer).toMatchObject({
      id: 32,
      status: "pending",
      courierUserId: 43,
    });
    expect(respond).toHaveBeenCalledWith({
      offerId: 31,
      courierUserId: 42,
      accept: false,
    });
  });
});
