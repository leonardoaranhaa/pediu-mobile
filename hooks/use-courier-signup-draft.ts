import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildCourierSignupDraft,
  courierSignupDraftHasProgress,
  courierSignupDraftKey,
  parseCourierSignupDraft,
  type CourierSignupDraft,
  type CourierSignupFields,
  type CourierSignupPhoto,
} from "@/lib/courier-signup-draft";

export async function readCourierSignupDraft(userId: number): Promise<CourierSignupDraft | null> {
  try {
    return parseCourierSignupDraft(await AsyncStorage.getItem(courierSignupDraftKey(userId)));
  } catch {
    return null;
  }
}

export async function writeCourierSignupDraft(userId: number, draft: CourierSignupDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(courierSignupDraftKey(userId), JSON.stringify(draft));
  } catch {
    // Storage full or unavailable: the form keeps working, only the draft is lost.
  }
}

export async function clearCourierSignupDraft(userId: number): Promise<void> {
  try {
    await AsyncStorage.removeItem(courierSignupDraftKey(userId));
  } catch {
    // Nothing to clean up.
  }
}

/** Wait after the last keystroke before writing the draft. */
const DRAFT_SAVE_DELAY_MS = 500;

function photoList(key: string): CourierSignupPhoto[] {
  return key ? (key.split(",") as CourierSignupPhoto[]) : [];
}

/**
 * Brings the courier sign-up back after the app was closed and keeps saving it
 * while the form is on screen. `onRestore` runs once with the saved draft;
 * `photoPicked` tells that a photo asked for again is back on screen.
 */
export function useCourierSignupDraft({
  userId,
  enabled,
  fields,
  photosPicked,
  accountPhone,
  onRestore,
}: {
  userId: number | null | undefined;
  enabled: boolean;
  fields: CourierSignupFields;
  photosPicked: CourierSignupPhoto[];
  accountPhone: string;
  onRestore: (draft: CourierSignupDraft) => void;
}) {
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [photosToRepeat, setPhotosToRepeat] = useState<CourierSignupPhoto[]>([]);
  const restoreRef = useRef(onRestore);
  restoreRef.current = onRestore;

  useEffect(() => {
    setReady(false);
    if (!enabled || !userId) return undefined;
    let active = true;
    void readCourierSignupDraft(userId).then((draft) => {
      if (!active) return;
      if (draft && courierSignupDraftHasProgress(draft)) {
        restoreRef.current(draft);
        setRestored(true);
        setPhotosToRepeat(draft.photosToRepeat);
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [enabled, userId]);

  // Compared as text so a new object with the same answers does not save again.
  const fieldsKey = JSON.stringify(fields);
  const pickedKey = photosPicked.join(",");
  const repeatKey = photosToRepeat.join(",");
  useEffect(() => {
    if (!ready || !enabled || !userId) return undefined;
    const timer = setTimeout(() => {
      const draft = buildCourierSignupDraft(JSON.parse(fieldsKey) as CourierSignupFields, {
        photosPicked: photoList(pickedKey),
        photosToRepeat: photoList(repeatKey),
      });
      if (courierSignupDraftHasProgress(draft, accountPhone)) void writeCourierSignupDraft(userId, draft);
      else void clearCourierSignupDraft(userId);
    }, DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready, enabled, userId, fieldsKey, pickedKey, repeatKey, accountPhone]);

  const photoPicked = useCallback((photo: CourierSignupPhoto) => {
    setPhotosToRepeat((list) => list.filter((item) => item !== photo));
  }, []);

  return { restored, photosToRepeat, photoPicked };
}
