import { useEffect, useRef } from "react";
import { Platform } from "react-native";

const MARK = "pediuTab";

/**
 * Web only: while `active` (a home tab other than Início is open), the
 * browser's back returns to Início instead of leaving the app (QA R1-50).
 * Android already does this with its back button.
 *
 * Switching tabs only replaces the address (?tab=), so there is no history
 * entry to go back to. This pushes one, keeping the router's own state in it
 * (the same page for the router), and calls `goHome` when back leaves it.
 */
export function useWebBackToHome(active: boolean, goHome: () => void) {
  const home = useRef(goHome);
  home.current = goHome;

  useEffect(() => {
    if (Platform.OS !== "web" || !active) return;
    if (typeof window === "undefined" || !window.history?.pushState) return;
    const mark = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const base: unknown = window.history.state;
    window.history.pushState({ ...(base && typeof base === "object" ? base : {}), [MARK]: mark }, "");
    const isOurs = () => (window.history.state as Record<string, unknown> | null)?.[MARK] === mark;
    let leftByBack = false;
    const onPop = () => {
      // Still on (or back to) our entry: another screen was closed, not the tab.
      if (isOurs()) return;
      leftByBack = true;
      home.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Went to Início with the tab bar: drop the entry pushed for the tab.
      // Checked after the router had its turn, so a navigation is not undone.
      if (leftByBack) return;
      setTimeout(() => {
        if (isOurs()) window.history.back();
      }, 0);
    };
  }, [active]);
}
