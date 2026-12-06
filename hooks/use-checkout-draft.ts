import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import {
  checkoutDraftKey,
  parseCheckoutDraft,
  type CheckoutDraft,
} from "@/lib/checkout-draft";

type DraftChoices = Omit<CheckoutDraft, "storeId" | "savedAt">;

/**
 * Loads the checkout choices saved for this store and saves new ones, so a
 * reload or a trip back to the bag keeps payment, tip and coupon.
 * `loaded` turns true once the saved draft (or its absence) is known.
 */
export function useCheckoutDraft(userId: number | undefined, storeId: number | undefined) {
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);

  useEffect(() => {
    if (!userId || !storeId) return;
    let active = true;
    setLoaded(false);
    AsyncStorage.getItem(checkoutDraftKey(userId))
      .then((raw) => {
        if (active) setDraft(parseCheckoutDraft(raw, storeId));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [storeId, userId]);

  const save = useCallback(
    (choices: DraftChoices) => {
      if (!userId || !storeId) return;
      void AsyncStorage.setItem(
        checkoutDraftKey(userId),
        JSON.stringify({ ...choices, storeId, savedAt: Date.now() }),
      ).catch(() => undefined);
    },
    [storeId, userId],
  );

  const clear = useCallback(() => {
    if (!userId) return;
    void AsyncStorage.removeItem(checkoutDraftKey(userId)).catch(() => undefined);
  }, [userId]);

  return { loaded, draft, save, clear };
}
