import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ASSISTANT_CONVERSATION_PREFIX,
  assistantConversationKey,
  parseAssistantConversation,
  serializeAssistantConversation,
  type ChatBubble,
} from "@/lib/assistant-conversation";

/** Removes every saved assistant conversation on this phone (sign-out). */
export async function clearAssistantConversations(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const ours = keys.filter((key) => key.startsWith(ASSISTANT_CONVERSATION_PREFIX));
    if (ours.length) await AsyncStorage.multiRemove(ours);
  } catch {
    // Storage unavailable: nothing was kept either.
  }
}

/**
 * The assistant conversation of this account, brought back when the chat
 * opens again and saved while it changes (QA R2-63).
 */
export function useAssistantConversation(userId: number | null | undefined, audience: string) {
  const key = assistantConversationKey(userId, audience);
  const [bubbles, setBubbles] = useState<ChatBubble[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    let active = true;
    touched.current = false;
    setLoadedKey(null);
    setBubbles([]);
    void (async () => {
      let saved: ChatBubble[] = [];
      try {
        saved = parseAssistantConversation(await AsyncStorage.getItem(key));
      } catch {
        saved = [];
      }
      if (!active) return;
      // A message sent while the phone was still reading comes after the saved ones.
      setBubbles((current) => (touched.current ? [...saved, ...current] : saved));
      setLoadedKey(key);
    })();
    return () => {
      active = false;
    };
  }, [key]);

  useEffect(() => {
    if (loadedKey !== key) return;
    void (async () => {
      try {
        if (bubbles.length) await AsyncStorage.setItem(key, serializeAssistantConversation(bubbles));
        else await AsyncStorage.removeItem(key);
      } catch {
        // Storage full or unavailable: the chat keeps working, only the copy is lost.
      }
    })();
  }, [bubbles, key, loadedKey]);

  const update = useCallback((next: ChatBubble[] | ((current: ChatBubble[]) => ChatBubble[])) => {
    touched.current = true;
    setBubbles(next);
  }, []);

  return { bubbles, setBubbles: update, loaded: loadedKey === key };
}
