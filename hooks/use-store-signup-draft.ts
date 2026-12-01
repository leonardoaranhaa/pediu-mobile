import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  parseStoreSignupDraft,
  storeSignupDraftKey,
  type StoreSignupDraft,
} from "@/lib/store-signup-draft";

export async function readStoreSignupDraft(
  userId: number,
): Promise<StoreSignupDraft | null> {
  try {
    return parseStoreSignupDraft(
      await AsyncStorage.getItem(storeSignupDraftKey(userId)),
    );
  } catch {
    return null;
  }
}

export async function writeStoreSignupDraft(
  userId: number,
  draft: StoreSignupDraft,
): Promise<void> {
  try {
    await AsyncStorage.setItem(storeSignupDraftKey(userId), JSON.stringify(draft));
  } catch {
    // Storage full or unavailable: the form keeps working, only the draft is lost.
  }
}

export async function clearStoreSignupDraft(userId: number): Promise<void> {
  try {
    await AsyncStorage.removeItem(storeSignupDraftKey(userId));
  } catch {
    // Nothing to clean up.
  }
}

/**
 * The store sign-up draft of this account, read again whenever the screen
 * gets focus (e.g. back from the form with more steps filled in).
 */
export function useStoreSignupDraft(userId: number | null | undefined) {
  const [draft, setDraft] = useState<StoreSignupDraft | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        setDraft(null);
        return undefined;
      }
      let active = true;
      void readStoreSignupDraft(userId).then((value) => {
        if (active) setDraft(value);
      });
      return () => {
        active = false;
      };
    }, [userId]),
  );
  return draft;
}
