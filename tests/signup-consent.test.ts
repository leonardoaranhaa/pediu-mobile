import { afterEach, describe, expect, it, vi } from "vitest";
import { privacyConsents, users } from "../drizzle/schema";
import { sdk } from "../server/_core/sdk";
import * as db from "../server/db";
import { appRouter } from "../server/routers";
import { CONSENT_VERSION } from "../shared/legal";

type Executor = "db" | "tx";
type Write = { via: Executor; table: unknown; values: any };

/** Records every insert and whether it ran inside the transaction. */
function fakeDatabase(options: { consentFails?: boolean } = {}) {
  const writes: Write[] = [];
  let nextUserId = 700;
  const executor = (via: Executor) => ({
    insert: (table: unknown) => ({
      values: (values: any) => {
        writes.push({ via, table, values });
        const outcome = () =>
          table === privacyConsents && options.consentFails
            ? Promise.reject(new Error("consent write failed"))
            : Promise.resolve(
                table === users
                  ? [{ ...values, id: nextUserId++, themePreference: "classic", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }]
                  : [],
              );
        return {
          returning: outcome,
          then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
            outcome().then(resolve, reject),
        };
      },
    }),
  });
  const database = {
    ...executor("db"),
    transaction: async <T>(work: (tx: ReturnType<typeof executor>) => Promise<T>) => work(executor("tx")),
  };
  return { database, writes };
}

function signup(input: { email: string; intent?: "customer" | "merchant" | "courier"; acceptedLegalVersion?: string }) {
  const caller = appRouter.createCaller({ req: {}, res: {}, user: null } as any);
  return caller.auth.signup({ name: "Pessoa Teste", password: "senha-segura-1", ...input });
}

describe("sign-up records the legal consent with the account", () => {
  afterEach(() => vi.restoreAllMocks());

  for (const [intent, role, accountRole] of [
    ["customer", "user", "customer"],
    ["merchant", "merchant", "merchant"],
    ["courier", "courier", "courier"],
  ] as const) {
    it(`stores terms and privacy acceptance in the same transaction for a ${intent}`, async () => {
      const fake = fakeDatabase();
      vi.spyOn(db, "getDb").mockResolvedValue(fake.database as any);
      const grant = vi.spyOn(db, "grantAccountRole").mockResolvedValue(undefined);
      vi.spyOn(sdk, "createSessionToken").mockResolvedValue("session-token");

      const result = await signup({
        email: `${intent}-consent@example.test`,
        intent,
        acceptedLegalVersion: CONSENT_VERSION,
      });

      const account = fake.writes.find((write) => write.table === users);
      const consent = fake.writes.find((write) => write.table === privacyConsents);
      expect(account?.via).toBe("tx");
      expect(account?.values).toMatchObject({ role, email: `${intent}-consent@example.test` });
      expect(consent?.via).toBe("tx");
      expect(consent?.values).toEqual([
        { userId: result.user.id, kind: "terms", version: CONSENT_VERSION },
        { userId: result.user.id, kind: "privacy", version: CONSENT_VERSION },
      ]);
      expect(grant).toHaveBeenCalledWith(result.user.id, accountRole);
      expect(result.token).toBe("session-token");
      expect(result.user).not.toHaveProperty("passwordHash");
    });
  }

  it("does not create the account when the consent cannot be saved", async () => {
    const fake = fakeDatabase({ consentFails: true });
    vi.spyOn(db, "getDb").mockResolvedValue(fake.database as any);
    const grant = vi.spyOn(db, "grantAccountRole").mockResolvedValue(undefined);
    const session = vi.spyOn(sdk, "createSessionToken").mockResolvedValue("session-token");

    await expect(
      signup({ email: "falha@example.test", intent: "customer", acceptedLegalVersion: CONSENT_VERSION }),
    ).rejects.toThrow();

    // Both writes ran inside one transaction, so the database rolls the account back.
    expect(fake.writes.map((write) => write.via)).toEqual(["tx", "tx"]);
    expect(grant).not.toHaveBeenCalled();
    expect(session).not.toHaveBeenCalled();
  });

  it("still lets an older build sign up without sending the consent", async () => {
    const fake = fakeDatabase();
    vi.spyOn(db, "getDb").mockResolvedValue(fake.database as any);
    vi.spyOn(db, "grantAccountRole").mockResolvedValue(undefined);
    vi.spyOn(sdk, "createSessionToken").mockResolvedValue("session-token");

    const result = await signup({ email: "versao-antiga@example.test" });

    expect(result.token).toBe("session-token");
    expect(fake.writes.some((write) => write.table === privacyConsents)).toBe(false);
  });

  it("refuses a consent version that is not a short label", async () => {
    const fake = fakeDatabase();
    vi.spyOn(db, "getDb").mockResolvedValue(fake.database as any);

    await expect(
      signup({ email: "versao@example.test", acceptedLegalVersion: "x".repeat(21) }),
    ).rejects.toThrow();
    expect(fake.writes).toHaveLength(0);
  });
});
