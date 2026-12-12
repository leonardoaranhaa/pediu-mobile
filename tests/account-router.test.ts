import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import {
  PHONE_ERROR,
  RESET_EMAIL_MESSAGE,
  RESET_SUPPORT_MESSAGE,
  SAME_PASSWORD_ERROR,
} from "../server/password-auth";
import { DEFAULT_NOTIFICATION_PREFERENCES, LAST_PAYMENT_METHOD_MESSAGE } from "../shared/account-rules";
import { LEGAL_CONTACT_EMAIL } from "../shared/legal";

const user = { id: 20, openId: "customer-20", name: "Cliente", email: "customer@test.local", phone: null, passwordHash: null, loginMethod: "test", role: "user" as const, themePreference: "classic", usesCustomerApp: 0, lastSignedIn: new Date() };
const profile = { ...user, createdAt: new Date(), updatedAt: new Date() };
const preferences = { id: 3, userId: 20, pixEnabled: 1, cardEnabled: 0, cashEnabled: 1, updatedAt: new Date() } as any;

describe("Pediu account and privacy contract", () => {
  afterEach(() => vi.restoreAllMocks());

  it("updates only the authenticated profile", async () => {
    const update = vi.spyOn(db, "updateUserProfile").mockResolvedValue({ ...profile, name: "Cliente Atualizado" });
    vi.spyOn(db, "getUserProfile").mockResolvedValue(profile);

    const caller = appRouter.createCaller({ user } as any);
    const result = await caller.pediu.account.profile.update({ name: "Cliente Atualizado" });

    expect(update).toHaveBeenCalledWith(20, { name: "Cliente Atualizado" });
    expect(result.name).toBe("Cliente Atualizado");
  });

  it("never sends the password hash to the app", async () => {
    // Found while running the UI journeys: profile.mine and profile.update
    // returned the whole users row, bcrypt hash included.
    const hashed = { ...profile, passwordHash: "$2b$12$abcdefghijklmnopqrstuv" };
    vi.spyOn(db, "getUserProfile").mockResolvedValue(hashed as any);
    vi.spyOn(db, "updateUserProfile").mockResolvedValue({ ...hashed, name: "Cliente Novo" } as any);

    const caller = appRouter.createCaller({ user } as any);
    const mine = await caller.pediu.account.profile.mine();
    const updated = await caller.pediu.account.profile.update({ name: "Cliente Novo" });

    expect(mine).not.toHaveProperty("passwordHash");
    expect(updated).not.toHaveProperty("passwordHash");
    expect(mine).toMatchObject({ id: 20, email: "customer@test.local" });
    expect(updated).toMatchObject({ name: "Cliente Novo" });
  });

  it("persists payment preferences for the authenticated user", async () => {
    vi.spyOn(db, "getCustomerPaymentPreferences").mockResolvedValue(preferences);
    const update = vi.spyOn(db, "updateCustomerPaymentPreferences").mockResolvedValue({ ...preferences, cardEnabled: 1 });

    const caller = appRouter.createCaller({ user } as any);
    const result = await caller.pediu.account.paymentPreferences.update({ cardEnabled: true });

    expect(update).toHaveBeenCalledWith(20, { cardEnabled: 1 });
    expect(result.cardEnabled).toBe(1);
  });

  it("exports only the authenticated user's data package", async () => {
    const exportData = vi.spyOn(db, "exportUserData").mockResolvedValue({ exportedAt: new Date().toISOString(), profile, addresses: [], orders: [], notifications: [], consents: [], supportTickets: [], paymentPreferences: null, courierProfile: null, notificationPreferences: null, loyalty: { account: null, history: [] }, couponsUsed: [], reviews: [], orderChatMessages: [], supportTicketMessages: [], accountPreferences: null });

    const caller = appRouter.createCaller({ user } as any);
    const result = await caller.pediu.experience.privacy.export();

    expect(exportData).toHaveBeenCalledWith(20);
    expect(result.profile.id).toBe(20);
  });

  it("creates an auditable assisted-deletion request instead of deleting immediately", async () => {
    const create = vi.spyOn(db, "createSupportTicket").mockResolvedValue(901);

    const caller = appRouter.createCaller({ user } as any);
    const result = await caller.pediu.experience.privacy.requestDeletion();

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ userId: 20, subject: "Solicitação de exclusão de conta" }));
    expect(result).toEqual({ ticketId: 901, success: true });
  });
});

describe("customer account fixes (QA round 2, front C)", () => {
  const previousEnv = { webhook: process.env.EMAIL_WEBHOOK_URL, base: process.env.EMAIL_VERIFICATION_BASE_URL };
  afterEach(() => {
    vi.restoreAllMocks();
    if (previousEnv.webhook === undefined) delete process.env.EMAIL_WEBHOOK_URL;
    else process.env.EMAIL_WEBHOOK_URL = previousEnv.webhook;
    if (previousEnv.base === undefined) delete process.env.EMAIL_VERIFICATION_BASE_URL;
    else process.env.EMAIL_VERIFICATION_BASE_URL = previousEnv.base;
  });

  it("saves, clears and checks the phone in personal data (R2-37)", async () => {
    const update = vi.spyOn(db, "updateUserProfile").mockImplementation(async (_id, input) => ({ ...profile, ...input }) as any);
    const caller = appRouter.createCaller({ user } as any);

    const saved = await caller.pediu.account.profile.update({ phone: " (11) 98765-4321 " });
    expect(update).toHaveBeenLastCalledWith(20, { phone: "(11) 98765-4321" });
    expect(saved.phone).toBe("(11) 98765-4321");

    await caller.pediu.account.profile.update({ phone: "" });
    expect(update).toHaveBeenLastCalledWith(20, { phone: null });

    await caller.pediu.account.profile.update({ name: "Ana" });
    expect(update).toHaveBeenLastCalledWith(20, { name: "Ana" });

    await expect(caller.pediu.account.profile.update({ phone: "1199" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: PHONE_ERROR,
    });
    expect(update).toHaveBeenCalledTimes(3);
  });

  it("exports the phone with the rest of the profile (R2-36)", () => {
    expect(Object.keys(db.EXPORTED_PROFILE_COLUMNS)).toEqual(expect.arrayContaining(["name", "email", "phone"]));
    expect(Object.keys(db.EXPORTED_PROFILE_COLUMNS)).not.toContain("passwordHash");
  });

  it("refuses to turn off the last payment method (R2-93)", async () => {
    vi.spyOn(db, "getCustomerPaymentPreferences").mockResolvedValue({ ...preferences, pixEnabled: 1, cardEnabled: 0, cashEnabled: 0 });
    const update = vi.spyOn(db, "updateCustomerPaymentPreferences").mockResolvedValue(preferences);
    const caller = appRouter.createCaller({ user } as any);

    await expect(caller.pediu.account.paymentPreferences.update({ pixEnabled: false })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: LAST_PAYMENT_METHOD_MESSAGE,
    });
    expect(update).not.toHaveBeenCalled();

    await caller.pediu.account.paymentPreferences.update({ cashEnabled: true });
    expect(update).toHaveBeenCalledWith(20, { cashEnabled: 1 });
  });

  it("refuses a new password equal to the current one (R2-90)", async () => {
    const caller = appRouter.createCaller({ user } as any);
    await expect(
      caller.auth.changePassword({ currentPassword: "senha-antiga-1", nextPassword: "senha-antiga-1" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: SAME_PASSWORD_ERROR });
  });

  it("tells the app whether e-mail can be sent (R2-38, R2-04)", async () => {
    const caller = appRouter.createCaller({ user: null } as any);
    delete process.env.EMAIL_WEBHOOK_URL;
    delete process.env.EMAIL_VERIFICATION_BASE_URL;
    expect(await caller.auth.emailChannels()).toEqual({ passwordReset: false, emailChange: false });
    process.env.EMAIL_WEBHOOK_URL = "https://mail.example.test/send";
    expect(await caller.auth.emailChannels()).toEqual({ passwordReset: true, emailChange: false });
    process.env.EMAIL_VERIFICATION_BASE_URL = "https://app.example.test";
    expect(await caller.auth.emailChannels()).toEqual({ passwordReset: true, emailChange: true });
  });

  it("points the password reset to a contact that works without signing in (R2-04)", () => {
    expect(RESET_SUPPORT_MESSAGE).toContain(LEGAL_CONTACT_EMAIL);
    expect(RESET_EMAIL_MESSAGE).toContain(LEGAL_CONTACT_EMAIL);
  });

  it("starts promotions off for accounts that never chose (R2-91)", () => {
    expect(DEFAULT_NOTIFICATION_PREFERENCES).toEqual({ orderUpdates: 1, supportMessages: 1, promotions: 0, pushEnabled: 1 });
  });
});
