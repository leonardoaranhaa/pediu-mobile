import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import * as profiles from "../server/admin-profile";
import { accountDisplayName, contactChanges, formatRating, maskDocument } from "../shared/admin-profile";
import { describeAuditEntry } from "../shared/admin-audit";

const admin = {
  id: 1,
  openId: "admin-1",
  name: "Admin",
  email: "admin@test.local",
  loginMethod: "test",
  role: "admin" as const,
  lastSignedIn: new Date(),
};
const merchant = { ...admin, id: 2, openId: "merchant-2", role: "merchant" as const };

describe("admin profile helpers", () => {
  it("masks documents keeping the last four digits", () => {
    expect(maskDocument("12345678901")).toBe("•••••••8901");
    expect(maskDocument("12.345.678/0001-90")).toBe("••••••••••0190");
    expect(maskDocument("")).toBeNull();
    expect(maskDocument(null)).toBeNull();
    expect(maskDocument("123")).toBe("•••");
  });

  it("names the account by name, e-mail or number", () => {
    expect(accountDisplayName({ id: 5, name: " Ana ", email: "a@b.c" })).toBe("Ana");
    expect(accountDisplayName({ id: 5, name: "", email: "a@b.c" })).toBe("a@b.c");
    expect(accountDisplayName({ id: 5 })).toBe("Conta #5");
  });

  it("lists only the fields that changed", () => {
    expect(contactChanges({ name: "Ana", phone: null }, { name: "Ana", phone: "(14) 99999-0000" })).toEqual({
      phone: { from: "", to: "(14) 99999-0000" },
    });
    expect(contactChanges({ name: "Ana", phone: "1" }, { name: "Ana" })).toEqual({});
  });

  it("reads the rating in Portuguese", () => {
    expect(formatRating(4.666, 3)).toBe("4,7 de 5 (3 avaliações)");
    expect(formatRating(5, 1)).toBe("5,0 de 5 (1 avaliação)");
    expect(formatRating(null, 0)).toBe("sem avaliações");
  });

  it("describes the new audit actions", () => {
    expect(
      describeAuditEntry({
        action: "user_updated",
        entityType: "user",
        entityId: 9,
        entityName: "Ana",
        actorName: "Leo",
        metadata: JSON.stringify({ changes: { phone: { from: "", to: "(14) 99999-0000" } } }),
      }).title,
    ).toBe("Conta Ana: telefone de (vazio) para (14) 99999-0000");
    expect(
      describeAuditEntry({
        action: "review_removed_by_admin",
        entityType: "review",
        entityId: 3,
        metadata: JSON.stringify({ reason: "Ofensa ao entregador" }),
        actorName: "Leo",
      }),
    ).toEqual({ title: "Avaliação #3 retirada pela equipe", detail: "Por Leo · Motivo: Ofensa ao entregador" });
  });
});

describe("admin profile routes", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps profiles and edits to the Pediu team", async () => {
    const caller = appRouter.createCaller({ user: merchant } as any);
    await expect(caller.admin.userProfile({ userId: 9 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.userUpdate({ userId: 9, name: "Ana" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller.admin.reviewModerate({ reviewId: 3, decision: "remove", reason: "Ofensa ao entregador" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("says when the account does not exist", async () => {
    vi.spyOn(profiles, "getAdminUserProfile").mockResolvedValue(undefined);
    const caller = appRouter.createCaller({ user: admin } as any);
    await expect(caller.admin.userProfile({ userId: 404 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("records a name or phone change in the audit trail, and nothing when nothing changed", async () => {
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    vi.spyOn(profiles, "updateAccountContact").mockResolvedValueOnce({
      before: { id: 9, name: "Ana", phone: null } as any,
      after: { id: 9, name: "Ana Lima", phone: null } as any,
    });
    const caller = appRouter.createCaller({ user: admin } as any);
    await expect(caller.admin.userUpdate({ userId: 9, name: "Ana Lima" })).resolves.toEqual({
      id: 9,
      name: "Ana Lima",
      phone: null,
    });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user_updated", entityType: "user", entityId: 9, actorId: 1 }),
    );
    expect(JSON.parse(audit.mock.calls[0][0].metadata!)).toEqual({
      changes: { name: { from: "Ana", to: "Ana Lima" } },
    });

    audit.mockClear();
    vi.spyOn(profiles, "updateAccountContact").mockResolvedValueOnce({
      before: { id: 9, name: "Ana", phone: null } as any,
      after: { id: 9, name: "Ana", phone: null } as any,
    });
    await caller.admin.userUpdate({ userId: 9, name: "Ana" });
    expect(audit).not.toHaveBeenCalled();
  });

  it("turns a bad phone into a message the admin can read", async () => {
    vi.spyOn(profiles, "updateAccountContact").mockRejectedValue(
      new Error("Telefone inválido. Use o DDD e o número, por exemplo (11) 98765-4321."),
    );
    const caller = appRouter.createCaller({ user: admin } as any);
    await expect(caller.admin.userUpdate({ userId: 9, phone: "123" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("Telefone inválido"),
    });
  });

  it("asks for a reason before removing a review and logs who removed it", async () => {
    const hide = vi.spyOn(profiles, "setReviewHiddenByAdmin").mockResolvedValue({
      reviewId: 3,
      orderId: 50,
      authorId: 9,
      target: "courier",
      wasHidden: false,
    });
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    const caller = appRouter.createCaller({ user: admin } as any);
    await expect(caller.admin.reviewModerate({ reviewId: 3, decision: "remove" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(hide).not.toHaveBeenCalled();

    await expect(
      caller.admin.reviewModerate({ reviewId: 3, decision: "remove", reason: "Ofensa ao entregador" }),
    ).resolves.toEqual({ reviewId: 3, hidden: true });
    expect(hide).toHaveBeenCalledWith({ reviewId: 3, hidden: true, adminId: 1 });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "review_removed_by_admin", entityType: "review", entityId: 3 }),
    );
  });
});
