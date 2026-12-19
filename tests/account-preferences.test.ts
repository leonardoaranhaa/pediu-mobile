import { describe, expect, it } from "vitest";
import {
  ACCOUNT_PREFERENCE_LINK_KEYS,
  ACCOUNT_PREFERENCE_SECTIONS,
  accountPreferenceSectionsFor,
  isCustomerAccount,
} from "../lib/account-preferences";

const keys = (user: Parameters<typeof accountPreferenceSectionsFor>[0]) =>
  accountPreferenceSectionsFor(user).flatMap((section) => section.links.map((link) => link.key));

describe("account preference surface", () => {
  it("keeps every preference area reachable from the account hub", () => {
    expect(ACCOUNT_PREFERENCE_LINK_KEYS).toEqual([
      "advanced",
      "notifications",
      "personal",
      "addresses",
      "payments",
      "privacy",
      "support",
    ]);
  });

  it("does not duplicate links or route targets", () => {
    const links = ACCOUNT_PREFERENCE_SECTIONS.flatMap((section) => section.links);
    expect(new Set(links.map((link) => link.key)).size).toBe(links.length);
    expect(new Set(links.map((link) => link.path)).size).toBe(links.length);
    expect(links.every((link) => link.path.startsWith("/account/"))).toBe(true);
  });

  it("hides a customer's addresses and Pediu Pay from couriers and store owners (R3-04)", () => {
    expect(keys({ role: "courier", roles: ["courier"] })).toEqual(["advanced", "notifications", "personal", "privacy", "support"]);
    expect(keys({ role: "merchant", roles: [] })).not.toContain("payments");
    const courierAccount = accountPreferenceSectionsFor({ role: "courier" }).find((section) => section.key === "account");
    expect(courierAccount?.label).toBe("CONTA");
  });

  it("keeps them for customers and guests, as the profile screen does", () => {
    expect(keys(null)).toEqual(ACCOUNT_PREFERENCE_LINK_KEYS);
    expect(keys({ role: "user", roles: [] })).toEqual(ACCOUNT_PREFERENCE_LINK_KEYS);
    expect(isCustomerAccount({ role: "user", roles: ["customer"] })).toBe(true);
    expect(isCustomerAccount({ role: "courier", roles: ["courier", "customer"] })).toBe(false);
  });
});
