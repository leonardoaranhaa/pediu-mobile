import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as closure from "../server/account-closure";

const customer = {
  id: 10,
  openId: "customer-10",
  name: "Cliente Teste",
  email: "cliente@test.local",
  loginMethod: "password",
  role: "user" as const,
  lastSignedIn: new Date(),
};

describe("delete account checks the password before the last question (QA R3-30)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("forwards checkOnly so the app can check without closing", async () => {
    const close = vi.spyOn(closure, "closeAccount").mockResolvedValue({ closed: false });
    const caller = appRouter.createCaller({ user: customer } as any);

    await expect(caller.pediu.account.profile.close({ password: "segredo123", checkOnly: true })).resolves.toEqual({ closed: false });
    expect(close).toHaveBeenCalledWith({ userId: 10, password: "segredo123", checkOnly: true });
  });

  it("says the password is wrong without talking about the current password", async () => {
    vi.spyOn(closure, "closeAccount").mockRejectedValue(new Error(closure.CLOSE_PASSWORD_ERROR));
    const caller = appRouter.createCaller({ user: customer } as any);

    await expect(caller.pediu.account.profile.close({ password: "errada", checkOnly: true })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: closure.CLOSE_PASSWORD_ERROR,
    });
    expect(closure.CLOSE_PASSWORD_ERROR).not.toMatch(/atual/);
  });
});
