import { describe, expect, it } from "vitest";
import { accessibleStateProps, rowAccessibilityLabel } from "../lib/accessible-state";

describe("accessibleStateProps (R2-24)", () => {
  it("does nothing without a state", () => {
    expect(accessibleStateProps({ accessibilityRole: "button" }, "web")).toBeNull();
    expect(accessibleStateProps({ accessibilityRole: "radio", accessibilityState: {} }, "android")).toBeNull();
  });

  it("announces a chosen radio as checked on the web", () => {
    expect(accessibleStateProps({ accessibilityRole: "radio", accessibilityState: { checked: true } }, "web")).toEqual({
      "aria-checked": true,
    });
    expect(accessibleStateProps({ accessibilityRole: "checkbox", accessibilityState: { checked: false } }, "web")).toEqual({
      "aria-checked": false,
    });
  });

  it("turns selected into checked for checkable roles, on every platform", () => {
    expect(accessibleStateProps({ accessibilityRole: "radio", accessibilityState: { selected: true } }, "android")).toEqual({
      accessibilityState: { selected: true, checked: true },
    });
    expect(accessibleStateProps({ role: "radio", accessibilityState: { selected: false } }, "web")).toEqual({
      accessibilityState: { selected: false, checked: false },
      "aria-checked": false,
    });
  });

  it("says pressed for chosen chips, selected for tabs, never selected for radios", () => {
    expect(accessibleStateProps({ accessibilityRole: "button", accessibilityState: { selected: true } }, "web")).toEqual({
      "aria-pressed": true,
    });
    expect(accessibleStateProps({ accessibilityState: { selected: false } }, "web")).toEqual({
      "aria-pressed": false,
    });
    expect(accessibleStateProps({ accessibilityRole: "tab", accessibilityState: { selected: true } }, "web")).toEqual({
      "aria-selected": true,
    });
    expect(accessibleStateProps({ accessibilityRole: "radio", accessibilityState: { checked: true, selected: true } }, "web")).toEqual({
      "aria-checked": true,
    });
  });

  it("maps disabled, expanded and busy on the web only", () => {
    const state = { disabled: true, expanded: false, busy: true };
    expect(accessibleStateProps({ accessibilityRole: "button", accessibilityState: state }, "web")).toEqual({
      "aria-disabled": true,
      "aria-expanded": false,
      "aria-busy": true,
    });
    expect(accessibleStateProps({ accessibilityRole: "button", accessibilityState: state }, "ios")).toBeNull();
  });

  it("keeps the caller's own aria props", () => {
    expect(
      accessibleStateProps({ accessibilityRole: "switch", accessibilityState: { checked: true }, "aria-checked": false }, "web"),
    ).toBeNull();
  });
});

describe("rowAccessibilityLabel (R2-76)", () => {
  it("puts a pause between the title and the explanation", () => {
    expect(rowAccessibilityLabel("Meus pedidos", "Acompanhe o que você pediu")).toBe("Meus pedidos. Acompanhe o que você pediu");
  });

  it("keeps a title that already ends in punctuation, and titles alone", () => {
    expect(rowAccessibilityLabel("Precisa de ajuda?", "Fale com a gente")).toBe("Precisa de ajuda? Fale com a gente");
    expect(rowAccessibilityLabel("Sair", undefined)).toBe("Sair");
    expect(rowAccessibilityLabel("Sair", "  ")).toBe("Sair");
  });
});
