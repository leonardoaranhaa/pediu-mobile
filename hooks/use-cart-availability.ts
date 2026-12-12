import { useCallback, useMemo } from "react";
import { useFocusEffect } from "expo-router";
import { trpc } from "@/lib/trpc";
import type { CartItem } from "@/lib/cart";

/**
 * The bag items the store can no longer sell (switched off, sold out or
 * archived), checked on the server whenever the screen comes into view.
 * Offline or before the answer, nothing is marked (QA R2-01).
 */
export function useCartAvailability(items: CartItem[], enabled: boolean) {
  const storeId = items[0]?.storeId;
  const productIds = useMemo(
    () => [...new Set(items.map((item) => item.id))].sort((a, b) => a - b).slice(0, 50),
    [items],
  );
  const query = trpc.pediu.checkout.availability.useQuery(
    { storeId: storeId ?? 1, productIds },
    {
      enabled: enabled && Boolean(storeId) && productIds.length > 0,
      staleTime: 15_000,
      retry: false,
    },
  );
  const refetch = query.refetch;
  useFocusEffect(
    useCallback(() => {
      if (enabled && storeId && productIds.length) void refetch();
    }, [enabled, productIds.length, refetch, storeId]),
  );
  const unavailableIds = useMemo(
    () => new Set(query.data?.unavailableProductIds ?? []),
    [query.data],
  );
  const unavailableItems = useMemo(
    () => items.filter((item) => unavailableIds.has(item.id)),
    [items, unavailableIds],
  );
  return { unavailableIds, unavailableItems };
}
