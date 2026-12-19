import { useEffect, useRef } from "react";
import { Platform } from "react-native";

const MARK = "pediuTab";

type HistoryLike = Pick<History, "state" | "replaceState">;

/**
 * Keeps `mark` on the current history entry when something else replaces
 * that entry's state. The router replaces the entry with only its own `{ id }`
 * after a tab switch (?tab=) and after closing a screen opened from the tab,
 * which erased the mark: the next back then looked like leaving the tab and
 * Endereços, Dados pessoais or Aparência went back to Início (QA R3-25).
 * Returns a function that puts the original `replaceState` back.
 */
export function keepHistoryMark(history: HistoryLike, key: string, mark: string) {
  const original = history.replaceState;
  const patched: History["replaceState"] = function (data, unused, url) {
    const current = history.state as Record<string, unknown> | null;
    const ours = current?.[key] === mark;
    const next =
      ours && (data == null || typeof data === "object") && (data as Record<string, unknown> | null)?.[key] === undefined
        ? { ...(data as Record<string, unknown> | null), [key]: mark }
        : data;
    return original.call(history, next, unused, url);
  };
  history.replaceState = patched;
  return () => {
    if (history.replaceState === patched) history.replaceState = original;
  };
}

/**
 * Web only: while `active` (a home tab other than Início is open), the
 * browser's back returns to Início instead of leaving the app (QA R1-50).
 * Android already does this with its back button.
 *
 * Switching tabs only replaces the address (?tab=), so there is no history
 * entry to go back to. This pushes one, keeping the router's own state in it
 * (the same page for the router), and calls `goHome` when back leaves it.
 * Back from a screen opened from the tab (Endereços, Aparência...) lands on
 * that entry again, so it returns to the tab, not to Início (QA R1-14).
 */
export function useWebBackToHome(
  active: boolean,
  goHome: () => void,
  /**
   * False while another screen (Ajuda...) is on top of the tab: a back that
   * closes a sheet there (the assistant) is not a back on the tab, and used
   * to send the hidden tab to Início (QA R3-53).
   */
  isFocused?: () => boolean,
) {
  const home = useRef(goHome);
  home.current = goHome;
  const focused = useRef(isFocused);
  focused.current = isFocused;

  useEffect(() => {
    if (Platform.OS !== "web" || !active) return;
    if (typeof window === "undefined" || !window.history?.pushState) return;
    const mark = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const base: unknown = window.history.state;
    window.history.pushState({ ...(base && typeof base === "object" ? base : {}), [MARK]: mark }, "");
    const restore = keepHistoryMark(window.history, MARK, mark);
    const isOurs = () => (window.history.state as Record<string, unknown> | null)?.[MARK] === mark;
    let leftByBack = false;
    const onPop = () => {
      // Still on (or back to) our entry: another screen was closed, not the tab.
      if (isOurs()) return;
      // A screen above the tab handled this back (it closed its own sheet).
      if (focused.current && !focused.current()) return;
      leftByBack = true;
      home.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Went to Início with the tab bar: drop the entry pushed for the tab.
      // Checked after the router had its turn, so a navigation is not undone.
      setTimeout(() => {
        if (!leftByBack && isOurs()) window.history.back();
        restore();
      }, 0);
    };
  }, [active]);
}
