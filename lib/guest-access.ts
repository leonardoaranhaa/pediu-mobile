export type SignupRole = "customer" | "merchant" | "courier";

export type AccountAction =
  | "cart"
  | "checkout"
  | "orders"
  | "favorite"
  | "seller"
  | "courier"
  | "profile"
  | "account";

const ACCOUNT_ACTIONS = new Set<AccountAction>([
  "cart",
  "checkout",
  "orders",
  "favorite",
  "seller",
  "courier",
  "profile",
  "account",
]);

export function needsAccount(action: string): boolean {
  return ACCOUNT_ACTIONS.has(action as AccountAction);
}

export function signupSteps(role: SignupRole): Array<"role" | "account" | "store" | "vehicle" | "pending"> {
  if (role === "merchant") return ["role", "account", "store"];
  if (role === "courier") return ["role", "account", "vehicle", "pending"];
  return ["role", "account"];
}

export function accountFields(role: SignupRole): Array<"name" | "email" | "phone" | "password"> {
  if (role === "customer") return ["name", "email", "phone", "password"];
  return ["name", "email", "phone", "password"];
}

/** After the welcome slides, a visitor lands in the store catalog. */
export function routeAfterWelcome(): "/(tabs)" {
  return "/(tabs)";
}

export type AuthIntent = {
  action: AccountAction;
  role?: SignupRole;
  returnTo?: string;
};

let intent: AuthIntent | null = null;

export function setAuthIntent(next: AuthIntent) {
  intent = next;
}

export function peekAuthIntent(): AuthIntent | null {
  return intent;
}

export function clearAuthIntent() {
  intent = null;
}

/**
 * Where to go after signing in: what the person was doing, else the team panel
 * for an admin (they landed on the customer Início, QA R2-102), else Início.
 */
/**
 * Opening the app already signed in: an admin starts on the team panel, as
 * after signing in, unless a link asked for a tab of Início (QA R5-07, R2-102).
 */
export function opensOnAdminPanel(
  user: { role?: string | null; roles?: readonly string[] | null } | null | undefined,
  params: { tab?: string; sellerTab?: string; assistant?: string } = {},
): boolean {
  const isAdmin = user?.role === "admin" || Boolean(user?.roles?.includes("admin"));
  return isAdmin && !params.tab && !params.sellerTab && !params.assistant;
}

export function takeAuthReturn(user?: { role?: string | null; roles?: readonly string[] | null } | null): string {
  const isAdmin = user?.role === "admin" || Boolean(user?.roles?.includes("admin"));
  const href = intent?.returnTo || (isAdmin ? "/admin" : "/(tabs)");
  intent = null;
  return href;
}
