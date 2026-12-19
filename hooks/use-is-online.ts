import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

/**
 * Whether React Query believes the device is online. On the web this follows
 * the browser's online/offline events; while false, queries and mutations
 * wait (paused) instead of failing.
 */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (notify) => onlineManager.subscribe(() => notify()),
    () => onlineManager.isOnline(),
    () => true,
  );
}
