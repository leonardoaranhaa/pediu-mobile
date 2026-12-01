import { describe, expect, it } from "vitest";
import {
  AUTH_REQUEST_CACHE_MS,
  clearAuthRequestCache,
  forgetAuthUser,
  rememberAuth,
  takeCachedAuth,
} from "../server/auth-request-cache";

describe("authenticated requests reuse one session lookup", () => {
  it("returns the same person for the cache window and then asks again", () => {
    clearAuthRequestCache();
    const user = { id: 7, openId: "p-7", name: "Ana" };
    rememberAuth("11:hash", user, 11, 1_000);
    expect(takeCachedAuth<typeof user>("11:hash", 1_000 + AUTH_REQUEST_CACHE_MS - 1)?.user).toEqual(user);
    expect(takeCachedAuth("11:hash", 1_000 + AUTH_REQUEST_CACHE_MS + 1)).toBeNull();
  });

  it("forgets a person after they change their account", () => {
    clearAuthRequestCache();
    rememberAuth("11:a", { id: 7, themePreference: "ocean" }, 11, 1_000);
    rememberAuth("12:b", { id: 8, themePreference: "classic" }, 12, 1_000);
    forgetAuthUser(7);
    expect(takeCachedAuth("11:a", 1_001)).toBeNull();
    expect(takeCachedAuth("12:b", 1_001)).not.toBeNull();
  });
});
