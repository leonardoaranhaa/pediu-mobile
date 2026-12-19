import { isNetworkError } from "./user-message";

/** What an admin list reads from a React Query result. */
export type AdminListQuery = {
  data: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  fetchStatus: "fetching" | "paused" | "idle";
  refetch: () => unknown;
};

export type AdminListView =
  | "rows"
  | "rows-offline"
  | "rows-error"
  | "loading"
  | "offline"
  | "error"
  | "empty"
  | "none";

/**
 * Which state an admin list is in. Offline the query pauses instead of
 * failing, so "no rows" is only "empty" when the server said so (QA R3-17).
 */
export function adminListView(query: Omit<AdminListQuery, "refetch">, online: boolean): AdminListView {
  const hasData = Array.isArray(query.data) ? query.data.length > 0 : query.data != null;
  const offline =
    !online || query.fetchStatus === "paused" || (query.isError && isNetworkError(query.error));
  if (hasData) return offline ? "rows-offline" : query.isError ? "rows-error" : "rows";
  if (query.isLoading) return "loading";
  if (offline) return "offline";
  if (query.isError) return "error";
  return query.data === undefined ? "none" : "empty";
}
