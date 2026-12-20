import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import * as passwordAuth from "../server/password-auth";
import { describeAuditEntry } from "../shared/admin-audit";
import { courierDocumentGaps, reviewReasonError } from "../shared/admin-review";

const admin = {
  id: 1,
  openId: "admin-1",
  name: "Admin",
  email: "admin@test.local",
  loginMethod: "test",
  role: "admin" as const,
  lastSignedIn: new Date(),
};
const merchant = { ...admin, id: 20, openId: "merchant-20", role: "merchant" as const };

const caller = () => appRouter.createCaller({ user: admin } as any);
const auditMetadata = (spy: { mock: { calls: unknown[][] } }) =>
  JSON.parse((spy.mock.calls[0][0] as { metadata: string }).metadata);

describe("Admin reviews say why and refuse unsafe approvals", () => {
  afterEach(() => vi.restoreAllMocks());

  it("refuses a store rejection without a reason and stores the reason it is given", async () => {
    vi.spyOn(db, "getStoreById").mockResolvedValue({ id: 4, name: "Loja Simulada 2", ownerId: 20 } as any);
    const save = vi.spyOn(db, "saveStoreOps").mockResolvedValue(undefined as any);
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);

    await expect(caller().admin.storeReview({ storeId: 4, decision: "rejected" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("motivo"),
    });
    await expect(
      caller().admin.storeReview({ storeId: 4, decision: "rejected", reason: " ok " }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(save).not.toHaveBeenCalled();

    await expect(
      caller().admin.storeReview({ storeId: 4, decision: "rejected", reason: "Cardápio sem preços" }),
    ).resolves.toMatchObject({ decision: "rejected" });
    expect(save).toHaveBeenCalledWith(4, { approvalStatus: "rejected" });
    expect(auditMetadata(audit)).toEqual({
      decision: "rejected",
      reason: "Cardápio sem preços",
      storeName: "Loja Simulada 2",
    });
  });

  it("shows the refusal reason to the store owner", async () => {
    vi.spyOn(db, "getStoreForOwner").mockResolvedValue({ id: 4, name: "Loja" } as any);
    vi.spyOn(db, "withStoreOps").mockResolvedValue({ id: 4, name: "Loja", approvalStatus: "rejected" } as any);
    vi.spyOn(db, "getLatestStoreReview").mockResolvedValue({
      decision: "rejected",
      reason: "Cardápio sem preços",
      createdAt: new Date(),
    });
    await expect(appRouter.createCaller({ user: merchant } as any).pediu.stores.mine()).resolves.toMatchObject({
      approvalStatus: "rejected",
      reviewReason: "Cardápio sem preços",
    });
  });

  it("needs a reason to suspend or reject a courier", async () => {
    vi.spyOn(db, "getCourierProfileById").mockResolvedValue({ id: 9, userId: 30 } as any);
    const review = vi.spyOn(db, "reviewCourierProfile").mockResolvedValue({ id: 9, status: "suspended" } as any);
    vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);

    await expect(caller().admin.courierReview({ profileId: 9, status: "suspended" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      caller().admin.courierReview({ profileId: 9, status: "rejected", reason: "" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(review).not.toHaveBeenCalled();

    await caller().admin.courierReview({ profileId: 9, status: "suspended", reason: "Reclamações de clientes" });
    expect(review).toHaveBeenCalledWith(9, "suspended", "Reclamações de clientes");
  });

  it("never approves a courier without documents, even if asked to", async () => {
    vi.spyOn(db, "getCourierProfileById").mockResolvedValue({
      id: 9,
      userId: 30,
      vehicleType: "moto",
      documentNumber: null,
      documentPhoto: null,
    } as any);
    const review = vi.spyOn(db, "reviewCourierProfile").mockResolvedValue({ id: 9, status: "approved" } as any);
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);

    await expect(caller().admin.courierReview({ profileId: 9, status: "approved" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
      message: expect.stringContaining("documentos"),
    });
    // The old "aprovar sem documentos" bypass is gone: an extra flag is ignored.
    await expect(
      caller().admin.courierReview({ profileId: 9, status: "approved", allowMissingDocuments: true } as any),
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(review).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  it("does not approve a courier whose data fails the checks", async () => {
    vi.spyOn(db, "getCourierProfileById").mockResolvedValue({
      id: 9,
      userId: 30,
      vehicleType: "moto",
      cpf: "52998224725",
      birthDate: "1995-05-10",
      documentNumber: "12345678900",
      cnhCategory: "A",
      cnhExpiresAt: "2020-01-01",
      cnhFirstLicenseAt: "2015-01-01",
      motoCategoryTwoYears: true,
      renavam: "01234567897",
      vehicleLicenseYear: new Date().getFullYear(),
      documentPhoto: "cnh.jpg",
      vehicleDocumentPhoto: "crlv.jpg",
      vehiclePhoto: "moto.jpg",
      selfiePhoto: "selfie.jpg",
    } as any);
    const review = vi.spyOn(db, "reviewCourierProfile").mockResolvedValue({ id: 9, status: "approved" } as any);
    vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    await expect(
      caller().admin.courierReview({
        profileId: 9,
        status: "approved",
        checklist: ["cnh_photo", "cnh_data", "face", "vehicle_document", "vehicle_photo", "qr_code"],
      }),
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringContaining("vencida") });
    expect(review).not.toHaveBeenCalled();
  });

  it("accepts a comma decimal for the credit price and explains a bad value", async () => {
    const update = vi.spyOn(db, "updatePlatformSettings").mockResolvedValue({} as any);
    vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    const base = { textModel: "gpt-x", imageModel: "img-x", imageQuality: "medium" as const, speechModel: "voz-x" };

    await caller().admin.intelligenceUpdate({ ...base, creditPrice: "0,5", dailyCap: "40" });
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ creditPrice: "0.50", dailyCap: 40 }));
    await caller().admin.intelligenceUpdate({ ...base, creditPrice: "1.5", dailyCap: 12 });
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ creditPrice: "1.50", dailyCap: 12 }));

    await expect(
      caller().admin.intelligenceUpdate({ ...base, creditPrice: "-5", dailyCap: 40 }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("Preço do crédito") });
    await expect(
      caller().admin.intelligenceUpdate({ ...base, creditPrice: "1,00", dailyCap: "0" }),
    ).rejects.toMatchObject({ message: expect.stringContaining("Limite diário") });
    expect(update).toHaveBeenCalledTimes(2);
  });

  it("passes the user search through and keeps the new reports admin-only", async () => {
    const list = vi.spyOn(db, "listAdminUsers").mockResolvedValue([]);
    await caller().admin.users({ limit: 20, offset: 0, search: " maria " });
    expect(list).toHaveBeenCalledWith(20, 0, "maria");

    const asMerchant = appRouter.createCaller({ user: merchant } as any);
    await expect(asMerchant.admin.orderDetail({ orderId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(asMerchant.admin.aiUsageByStore()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      asMerchant.admin.storeReview({ storeId: 4, decision: "rejected", reason: "Sem motivo real" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("filters stores by review state and counts the ones waiting (QA R3-15)", async () => {
    const list = vi.spyOn(db, "listAdminStores").mockResolvedValue([{ id: 6, name: "Padaria Nova" }] as any);
    vi.spyOn(db, "attachStoreOps").mockImplementation(async (rows: any[]) =>
      rows.map((row) => ({ ...row, approvalStatus: "pending" })) as any,
    );
    await expect(caller().admin.stores({ limit: 50, offset: 0, approval: "pending" })).resolves.toMatchObject([
      { id: 6, approvalStatus: "pending" },
    ]);
    expect(list).toHaveBeenCalledWith(50, 0, "pending");
    await caller().admin.stores({ limit: 50, offset: 0 });
    expect(list).toHaveBeenLastCalledWith(50, 0, undefined);
  });

  it("lists a refused store with the reason the team gave (QA R3-20)", async () => {
    vi.spyOn(db, "listAdminStores").mockResolvedValue([{ id: 7, name: "Lanchonete" }] as any);
    vi.spyOn(db, "attachStoreOps").mockImplementation(async (rows: any[]) =>
      rows.map((row) => ({ ...row, approvalStatus: "rejected" })) as any,
    );
    const reasons = vi
      .spyOn(db, "attachStoreReviewReasons")
      .mockImplementation(async (rows: any[]) => rows.map((row) => ({ ...row, reviewReason: "Cardápio sem preços" })));
    await expect(caller().admin.stores({ limit: 50, offset: 0 })).resolves.toMatchObject([
      { id: 7, approvalStatus: "rejected", reviewReason: "Cardápio sem preços" },
    ]);
    expect(reasons).toHaveBeenCalledWith([{ id: 7, name: "Lanchonete", approvalStatus: "rejected" }]);
  });

  it("records each password reset code in the audit trail (QA R3-18)", async () => {
    vi.spyOn(passwordAuth, "issuePasswordReset").mockResolvedValue({
      code: "12345678",
      expiresAt: "2026-12-12T15:30:00.000Z",
      userId: 42,
      email: "maria@test.local",
    });
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    await expect(caller().admin.issuePasswordReset({ email: "maria@test.local" })).resolves.toEqual({
      code: "12345678",
      expiresAt: "2026-12-12T15:30:00.000Z",
      email: "maria@test.local",
    });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 1, action: "password_reset_issued", entityType: "user", entityId: 42 }),
    );
    expect(auditMetadata(audit)).not.toHaveProperty("code");
    const view = describeAuditEntry({
      action: "password_reset_issued",
      entityType: "user",
      entityId: 42,
      metadata: JSON.stringify(auditMetadata(audit)),
      actorName: "Admin Simulação",
      entityName: "Maria",
    });
    expect(view.title).toBe("Código de nova senha gerado para Maria (maria@test.local)");
    expect(view.detail).toContain("Por Admin Simulação");
  });

  it("opens one order with its items for the team", async () => {
    vi.spyOn(db, "getAdminOrderDetail").mockResolvedValue({
      order: { id: 6 },
      items: [{ id: 1, quantity: 2, unitPrice: "10.00", productName: "Pastel" }],
    } as any);
    await expect(caller().admin.orderDetail({ orderId: 6 })).resolves.toMatchObject({
      items: [{ productName: "Pastel" }],
    });
    vi.spyOn(db, "getAdminOrderDetail").mockResolvedValue(null);
    await expect(caller().admin.orderDetail({ orderId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("Review rules shared by the screens and the server", () => {
  it("asks for a real reason", () => {
    expect(reviewReasonError("")).toMatch(/motivo/);
    expect(reviewReasonError("  ok  ")).toMatch(/motivo/);
    expect(reviewReasonError("Documento ilegível")).toBeNull();
  });

  it("lists the courier documents still missing", () => {
    expect(courierDocumentGaps({})).toEqual([
      "CPF e dados novos da CNH",
      "número da CNH",
      "foto da CNH",
      "foto do veículo",
      "selfie",
    ]);
    const sent = { cpf: "52998224725", documentNumber: "1", documentPhoto: "a", vehiclePhoto: "b", selfiePhoto: "c" };
    expect(courierDocumentGaps(sent)).toEqual([]);
    expect(courierDocumentGaps({ ...sent, vehicleType: "moto" })).toEqual(["documento do veículo"]);
    expect(courierDocumentGaps({ ...sent, vehicleType: "bike" })).toEqual([]);
  });
});

describe("Audit trail in plain Portuguese", () => {
  afterEach(() => vi.restoreAllMocks());

  it("names the decision, the store and who made it", () => {
    const view = describeAuditEntry({
      action: "store_reviewed",
      entityType: "store",
      entityId: 4,
      metadata: JSON.stringify({ decision: "rejected", reason: "Cardápio sem preços" }),
      actorName: "Admin Simulação",
      entityName: "Loja Simulada 2",
    });
    expect(view.title).toBe("Loja Simulada 2 recusada");
    expect(view.detail).toContain("Por Admin Simulação");
    expect(view.detail).toContain("Motivo: Cardápio sem preços");
  });

  it("does not repeat \"Loja\" and says what changed in the AI settings (QA R3-21)", () => {
    const store = (entityName: string) =>
      describeAuditEntry({
        action: "store_reviewed",
        entityType: "store",
        entityId: 6,
        metadata: JSON.stringify({ decision: "approved" }),
        entityName,
      }).title;
    expect(store("Loja Simulada 5")).toBe("Loja Simulada 5 aprovada");
    expect(store("Padaria Nova")).toBe("Loja Padaria Nova aprovada");

    const ai = describeAuditEntry({
      action: "ai_settings_updated",
      entityType: "platform_settings",
      entityId: 1,
      metadata: JSON.stringify({
        changes: { creditPrice: { from: "1.00", to: "0.50" }, dailyCap: { from: "40", to: "20" } },
      }),
    });
    expect(ai.title).toBe(
      "Configuração de IA: preço do crédito de R$ 1,00 para R$ 0,50; limite diário de 40 para 20",
    );
  });

  it("records the old and new AI settings (QA R3-21)", async () => {
    vi.spyOn(db, "getPlatformSettings").mockResolvedValue({
      textModel: "gpt-x",
      imageModel: "img-x",
      imageQuality: "medium",
      speechModel: "voz-x",
      creditPrice: "1.00",
      dailyCap: 40,
    } as any);
    vi.spyOn(db, "updatePlatformSettings").mockResolvedValue({} as any);
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    await caller().admin.intelligenceUpdate({
      textModel: "gpt-x",
      imageModel: "img-x",
      imageQuality: "medium",
      speechModel: "voz-x",
      creditPrice: "0,5",
      dailyCap: "40",
    });
    expect(auditMetadata(audit).changes).toEqual({ creditPrice: { from: "1.00", to: "0.50" } });
  });

  it("never shows the raw codes", () => {
    for (const action of [
      "courier_suspended",
      "support_ticket_status_updated",
      "ai_settings_updated",
      "store_updated",
      "something_new",
    ]) {
      const view = describeAuditEntry({
        action,
        entityType: "support_ticket",
        entityId: 3,
        metadata: JSON.stringify({ status: "closed" }),
      });
      expect(view.title).not.toMatch(/_/);
    }
  });
});
