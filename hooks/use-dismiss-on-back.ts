import { useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";

const MARK = "pediuSheet";

/**
 * While the calling sheet is mounted, "back" closes it instead of leaving the
 * screen (or the app): the Android back button, and on the web the browser's
 * back (a history entry is pushed for the sheet) and the Escape key.
 * Inside a React Native `Modal`, Android back goes to `onRequestClose` first;
 * this hook covers the sheet wherever else it is shown.
 */
export function useDismissOnBack(onDismiss: () => void) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => {
    if (Platform.OS !== "web") {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        dismiss.current();
        return true;
      });
      return () => subscription.remove();
    }
    if (typeof window === "undefined" || !window.history?.pushState) return;
    const mark = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    // Keep the router's own state in the entry, so it sees the same page.
    const base: unknown = window.history.state;
    window.history.pushState(
      { ...(base && typeof base === "object" ? base : {}), [MARK]: mark },
      "",
    );
    const isOurs = () => (window.history.state as Record<string, unknown> | null)?.[MARK] === mark;
    let leftByBack = false;
    const onPop = () => {
      if (isOurs()) return;
      leftByBack = true;
      dismiss.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss.current();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      // Closed with its own button: drop the entry pushed for it. Checked after the
      // router had its turn, so a navigation started from the sheet is not undone.
      if (leftByBack) return;
      setTimeout(() => {
        if (isOurs()) window.history.back();
      }, 0);
    };
  }, []);
}
