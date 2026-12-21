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

/** Reports an unexpected server error. tRPC errors the user caused (bad input,
 * not logged in, not found) are expected and are left out. */
export function captureServerError(
  error: unknown,
  context?: { procedure?: string; code?: string },
) {
  if (!enabled) return;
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
  if (context?.code && expected.has(context.code)) return;
  Sentry.withScope((scope) => {
    if (context?.procedure) scope.setTag("trpc.procedure", context.procedure);
    if (context?.code) scope.setTag("trpc.code", context.code);
    Sentry.captureException(error);
  });
}

export { Sentry };
