import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "web" } }));

import { keepHistoryMark } from "../hooks/use-web-back-to-home";

function fakeHistory(initial: unknown) {
  const history = {
    state: initial as unknown,
    replaceState(data: unknown, _unused?: string, _url?: string) {
      history.state = data;
    },
  };
  return history;
}

describe("profile tab entry survives the router's replaceState (QA R3-25)", () => {
  it("keeps the mark when the router replaces our entry with only its id", () => {
    const history = fakeHistory({ id: "home", pediuTab: "m1" });
    const restore = keepHistoryMark(history as unknown as History, "pediuTab", "m1");

    // After a tab switch or closing Endereços, the router writes just { id }.
    history.replaceState({ id: "home" }, "", "/?tab=profile");
    expect(history.state).toEqual({ id: "home", pediuTab: "m1" });

    restore();
    history.replaceState({ id: "home" }, "", "/");
    expect(history.state).toEqual({ id: "home" });
  });

  it("does not mark other entries, so back from the tab still goes to Início", () => {
    const history = fakeHistory({ id: "home" });
    const restore = keepHistoryMark(history as unknown as History, "pediuTab", "m1");

    history.replaceState({ id: "home" }, "", "/");
    expect(history.state).toEqual({ id: "home" });
    restore();
  });
});
