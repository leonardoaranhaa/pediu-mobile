import { describe, expect, it } from "vitest";
import {
  hasCompletedOnboarding,
  isOnboardingExemptPath,
  parseOnboardingPage,
  serializeOnboardingPage,
  shouldRedirectToOnboarding,
} from "../lib/onboarding-gate";

describe("onboarding page memory (R2-78)", () => {
  it("round-trips a story page and the closing location page", () => {
    expect(parseOnboardingPage(serializeOnboardingPage(2), 4)).toBe(2);
    expect(parseOnboardingPage(serializeOnboardingPage("where"), 4)).toBe("where");
  });

  it("ignores missing, first, unknown and out-of-range pages", () => {
    expect(parseOnboardingPage(null, 4)).toBeNull();
    expect(parseOnboardingPage("0", 4)).toBeNull();
    expect(parseOnboardingPage("4", 4)).toBeNull();
    expect(parseOnboardingPage("-1", 4)).toBeNull();
    expect(parseOnboardingPage("abc", 4)).toBeNull();
  });
});

describe("onboarding first-access gate", () => {
  it("recognizes only the persisted completion marker", () => {
    expect(hasCompletedOnboarding("1")).toBe(true);
    expect(hasCompletedOnboarding(null)).toBe(false);
    expect(hasCompletedOnboarding("0")).toBe(false);
    expect(hasCompletedOnboarding("true")).toBe(false);
  });

  it("keeps onboarding, OAuth and authentication routes accessible", () => {
    expect(isOnboardingExemptPath("/onboarding")).toBe(true);
    expect(isOnboardingExemptPath("/oauth/callback")).toBe(true);
    expect(isOnboardingExemptPath("/login")).toBe(true);
    expect(isOnboardingExemptPath("/register")).toBe(true);
    expect(isOnboardingExemptPath("/forgot-password")).toBe(true);
    expect(isOnboardingExemptPath("/auth/mfa")).toBe(true);
    expect(isOnboardingExemptPath("/(tabs)")).toBe(false);
  });

  it("opens the public legal pages on a first visit", () => {
    expect(isOnboardingExemptPath("/legal/terms")).toBe(true);
    expect(isOnboardingExemptPath("/legal/privacy")).toBe(true);
    expect(isOnboardingExemptPath("/legal/delete-account")).toBe(true);
    expect(isOnboardingExemptPath("/legal")).toBe(false);
    expect(isOnboardingExemptPath("/account/privacy")).toBe(false);
    expect(
      shouldRedirectToOnboarding({ hydrated: true, completed: false, pathname: "/legal/privacy" }),
    ).toBe(false);
  });

  it("redirects only after hydration for an incomplete user", () => {
    expect(
      shouldRedirectToOnboarding({ hydrated: false, completed: false, pathname: "/login" }),
    ).toBe(false);
    expect(
      shouldRedirectToOnboarding({ hydrated: true, completed: true, pathname: "/login" }),
    ).toBe(false);
    expect(
      shouldRedirectToOnboarding({ hydrated: true, completed: false, pathname: "/onboarding" }),
    ).toBe(false);
    expect(
      shouldRedirectToOnboarding({ hydrated: true, completed: false, pathname: "/login" }),
    ).toBe(false);
    expect(
      shouldRedirectToOnboarding({ hydrated: true, completed: false, pathname: "/market" }),
    ).toBe(true);
  });
});
