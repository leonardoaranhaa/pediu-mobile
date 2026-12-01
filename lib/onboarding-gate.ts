export const ONBOARDING_STORAGE_KEY = "pediu:onboarding-complete";
export const ONBOARDING_COMPLETE_VALUE = "1";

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
