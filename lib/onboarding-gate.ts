export const ONBOARDING_STORAGE_KEY = "pediu:onboarding-complete";
export const ONBOARDING_COMPLETE_VALUE = "1";
/** The welcome page the person was on, so reopening the app does not restart it (R2-78). */
export const ONBOARDING_PAGE_KEY = "pediu:onboarding-page";

/** A story index, or "where" for the closing "Onde você quer receber?" page. */
export type OnboardingPage = number | "where";

export function serializeOnboardingPage(page: OnboardingPage): string {
  return page === "where" ? "where" : String(page);
}

/** The saved page, or null when there is none or it no longer exists. */
export function parseOnboardingPage(value: string | null | undefined, slideCount: number): OnboardingPage | null {
  if (value === "where") return "where";
  if (!value || !/^\d+$/.test(value)) return null;
  const index = Number(value);
  return index > 0 && index < slideCount ? index : null;
}

const EXEMPT_PATHS = new Set([
  "/onboarding",
  "/oauth/callback",
  "/login",
  "/register",
  "/forgot-password",
  "/auth/mfa",
]);

// Terms, privacy policy and account deletion are public web pages too (store
// listings link to them), so a first visit must show the text, not onboarding.
const EXEMPT_PREFIXES = ["/legal/"];

let rememberedComplete = false;

export function hasCompletedOnboarding(value: string | null | undefined): boolean {
  return value === ONBOARDING_COMPLETE_VALUE;
}

export function rememberOnboardingComplete(): void {
  rememberedComplete = true;
}

export function onboardingRememberedComplete(): boolean {
  return rememberedComplete;
}

export function isOnboardingExemptPath(pathname: string): boolean {
  return (
    EXEMPT_PATHS.has(pathname) ||
    EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

export function shouldRedirectToOnboarding({
  hydrated,
  completed,
  pathname,
}: {
  hydrated: boolean;
  completed: boolean;
  pathname: string;
}): boolean {
  return hydrated && !completed && !isOnboardingExemptPath(pathname);
}
