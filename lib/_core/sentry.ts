import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import { Platform } from "react-native";

// Error monitoring for the app. Off unless EXPO_PUBLIC_SENTRY_DSN is set in the
// EAS build environment, so dev runs, the web preview and the QA personas never
// send anything. Privacy: no IP, user name, e-mail or request bodies are sent.

let enabled = false;

type AppErrorEvent = Parameters<NonNullable<Sentry.ReactNativeOptions["beforeSend"]>>[0];

export function scrubAppEvent(event: AppErrorEvent): AppErrorEvent {
  if (event.user) {
    event.user = event.user.id ? { id: String(event.user.id) } : {};
  }
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
  }
  return event;
}

export function initAppSentry() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn || enabled || Platform.OS === "web") return enabled;
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT?.trim() || "production",
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    enableLogs: true,
    beforeSend: (event) => scrubAppEvent(event),
    beforeBreadcrumb: (breadcrumb) => {
      // Network breadcrumbs keep the route, never the query string.
      if (breadcrumb.data && typeof breadcrumb.data.url === "string") {
        breadcrumb.data.url = breadcrumb.data.url.split("?")[0];
      }
      return breadcrumb;
    },
  });
  enabled = true;
  return enabled;
}

export function isAppSentryEnabled() {
  return enabled;
}

/** The id of the last error sent, for the future "Relatar problema" ticket. */
export function lastAppErrorId(): string | undefined {
  return enabled ? Sentry.lastEventId() : undefined;
}

/** Links errors to the signed-in account by its id only. */
export function setAppErrorUser(userId: string | number | null) {
  if (!enabled) return;
  Sentry.setUser(userId == null ? null : { id: String(userId) });
}

/** Sends one test error from the app; returns false when Sentry is off. */
export function sendAppTestError(): boolean {
  if (!enabled) return false;
  Sentry.captureException(new Error("Teste do monitoramento de erros (app)"));
  return true;
}

/** What a support ticket carries to tie it to the app's last error. */
export function supportDiagnostics(): {
  appEventId?: string;
  appVersion?: string;
  platform?: "android" | "ios" | "web";
} {
  const platform = Platform.OS === "android" || Platform.OS === "ios" || Platform.OS === "web" ? Platform.OS : undefined;
  const appVersion = Constants.expoConfig?.version ?? undefined;
  return { appEventId: lastAppErrorId(), appVersion, platform };
}

/** Marks a sent support ticket in Sentry, next to the app's own errors. */
export function reportSupportTicketFromApp(ticketId: number) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    scope.setLevel("info");
    scope.setTag("support.ticket_id", String(ticketId));
    Sentry.captureMessage(`Chamado de suporte #${ticketId} (app)`);
  });
}
