import * as Sentry from "@sentry/node";

// Error monitoring for the API. Off unless SENTRY_DSN is set (Render env), so
// local runs, tests and the QA stack never send anything.
// Privacy: no IP, cookies, headers, request body or user fields leave the server.

let enabled = false;

export function scrubEvent<T extends Sentry.ErrorEvent>(event: T): T {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.query_string;
  }
  if (event.user) {
    event.user = event.user.id ? { id: String(event.user.id) } : {};
  }
  return event;
}

export function initServerSentry() {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn || enabled) return enabled;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT?.trim() || process.env.NODE_ENV || "development",
    release: process.env.RENDER_GIT_COMMIT?.trim() || undefined,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.1"),
    beforeSend: (event) => scrubEvent(event),
  });
  enabled = true;
  return enabled;
}

export function isServerSentryEnabled() {
  return enabled;
}

// Ordering, checkout and payments: a refusal there blocks a sale, so even an
// "expected" error (bad input, conflict) is kept, as a warning, to spot a flow
// that refuses every customer.
const CRITICAL_PREFIXES = ["pediu.checkout.", "pediu.orders.", "pediu.payments."];
const NEVER_REPORTED = new Set(["UNAUTHORIZED", "TOO_MANY_REQUESTS"]);

export function isCriticalProcedure(procedure?: string) {
  return !!procedure && CRITICAL_PREFIXES.some((prefix) => procedure.startsWith(prefix));
}

/** Reports a server error. Outside ordering, checkout and payments, errors the
 * user caused (bad input, not logged in, not found) are expected and left out. */
export function captureServerError(
  error: unknown,
  context?: { procedure?: string; code?: string },
) {
  if (!enabled) return;
  if (context?.code && NEVER_REPORTED.has(context.code)) return;
  const expected = new Set([
    "BAD_REQUEST",
    "UNAUTHORIZED",
    "FORBIDDEN",
    "NOT_FOUND",
    "CONFLICT",
    "TOO_MANY_REQUESTS",
    "PRECONDITION_FAILED",
    "PARSE_ERROR",
  ]);
  const isExpected = !!context?.code && expected.has(context.code);
  if (isExpected && !isCriticalProcedure(context?.procedure)) return;
  Sentry.withScope((scope) => {
    if (isExpected) scope.setLevel("warning");
    if (context?.procedure) scope.setTag("trpc.procedure", context.procedure);
    if (context?.code) scope.setTag("trpc.code", context.code);
    Sentry.captureException(error);
  });
}

/** Marks a support ticket in Sentry, linked to the last app error, so the
 * daily triage sees reports and errors side by side. The ticket text stays in
 * the database and is never sent. */
export function reportSupportTicket(input: {
  ticketId: number;
  appEventId?: string;
  appVersion?: string;
  platform?: string;
}) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    scope.setLevel("info");
    scope.setTag("support.ticket_id", String(input.ticketId));
    if (input.appEventId) scope.setTag("support.app_event_id", input.appEventId);
    if (input.appVersion) scope.setTag("app.version", input.appVersion);
    if (input.platform) scope.setTag("app.platform", input.platform);
    Sentry.captureMessage(`Chamado de suporte #${input.ticketId}`);
  });
}

export { Sentry };
