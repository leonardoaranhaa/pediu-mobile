import { describe, expect, it } from "vitest";
import { themeOnSignIn } from "../lib/app-preferences-core";
import {
  APPEARANCE_MODES,
  normalizeAppearanceMode,
  resolveColorScheme,
} from "../lib/appearance-mode";
import { announceCartAdded, cartAddedMessage, subscribeCartAdded } from "../lib/cart-feedback";
import { trackRefreshMs } from "../lib/order-copy";
import {
  emailError,
  passwordError,
  signupBlockerSummary,
  signupFieldErrors,
} from "../lib/signup-validation";
import { friendlyUserMessage, isNetworkError, OFFLINE_MESSAGE } from "../lib/user-message";

describe("sign-up field messages", () => {
  it("says what is wrong with the e-mail", () => {
    expect(emailError("rita.cassia.gmail.com")).toMatch(/Falta o @/);
    expect(emailError("rita@gmail")).toMatch(/depois do @/);
    expect(emailError("rita @gmail.com")).toMatch(/espaços/);
    expect(emailError("")).toBe("Informe seu e-mail.");
    expect(emailError(" rita@gmail.com ")).toBeUndefined();
  });

  it("counts the missing password characters", () => {
    expect(passwordError("abcdef")).toMatch(/faltam 2/);
    expect(passwordError("abcdefg")).toMatch(/falta 1\)/);
    expect(passwordError("abcdefgh")).toBeUndefined();
    expect(passwordError("x".repeat(73))).toMatch(/no máximo 72/);
  });

  it("lists every blocking field next to the button, then the terms", () => {
    const errors = signupFieldErrors({ name: "Rita", email: "rita.gmail.com", password: "123" });
    expect(Object.keys(errors).sort()).toEqual(["email", "password"]);
    expect(signupBlockerSummary(errors, false)).toBe(
      "Para continuar, confira o e-mail e a senha e marque a caixa dos Termos de uso e da Política de privacidade.",
    );
    expect(signupBlockerSummary(errors, true)).toBe("Para continuar, confira o e-mail e a senha.");
    const ok = signupFieldErrors({ name: "Rita", email: "rita@gmail.com", password: "12345678" });
    expect(ok).toEqual({});
    expect(signupBlockerSummary(ok, false)).toMatch(/Termos de uso/);
    expect(signupBlockerSummary(ok, true)).toBeUndefined();
  });
});

describe("visitor theme carried into the account", () => {
  it("carries the visitor pick into a new or still-default account", () => {
    expect(themeOnSignIn({ account: "classic", visitor: "ocean", rememberedForAccount: null })).toEqual({
      themeId: "ocean",
      saveToAccount: true,
    });
    expect(themeOnSignIn({ account: undefined, visitor: "sunset", rememberedForAccount: null })).toEqual({
      themeId: "sunset",
      saveToAccount: true,
    });
  });

  it("keeps the account's own choice otherwise", () => {
    // The account already has a palette of its own.
    expect(themeOnSignIn({ account: "sunset", visitor: "ocean", rememberedForAccount: null })).toEqual({
      themeId: "sunset",
      saveToAccount: false,
    });
    // This account already signed in on this device: its choice stands.
    expect(themeOnSignIn({ account: "classic", visitor: "ocean", rememberedForAccount: "classic" })).toEqual({
      themeId: "classic",
      saveToAccount: false,
    });
    // The visitor never picked anything but the default.
    expect(themeOnSignIn({ account: "classic", visitor: "classic", rememberedForAccount: null })).toEqual({
      themeId: "classic",
      saveToAccount: false,
    });
    expect(themeOnSignIn({ account: "bogus", visitor: null, rememberedForAccount: null })).toEqual({
      themeId: undefined,
      saveToAccount: false,
    });
  });
});

describe("appearance mode", () => {
  it("offers Sistema, Claro and Escuro, and falls back to the phone", () => {
    expect(APPEARANCE_MODES).toEqual(["system", "light", "dark"]);
    expect(normalizeAppearanceMode("dark")).toBe("dark");
    expect(normalizeAppearanceMode("light")).toBe("light");
    expect(normalizeAppearanceMode("system")).toBe("system");
    expect(normalizeAppearanceMode(null)).toBe("system");
    expect(normalizeAppearanceMode("weird")).toBe("system");
  });

  it("follows the phone only in system mode", () => {
    expect(resolveColorScheme("system", "dark")).toBe("dark");
    expect(resolveColorScheme("system", "light")).toBe("light");
    expect(resolveColorScheme("system", null)).toBe("light");
    expect(resolveColorScheme("light", "dark")).toBe("light");
    expect(resolveColorScheme("dark", "light")).toBe("dark");
  });
});

describe("connection errors", () => {
  it("are told apart from other failures", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError(new Error("Network request failed"))).toBe(true);
    expect(isNetworkError(new Error("Cupom inválido"))).toBe(false);
    expect(isNetworkError(null)).toBe(false);
    expect(friendlyUserMessage("TypeError: Failed to fetch")).toBe(OFFLINE_MESSAGE);
    expect(friendlyUserMessage("Cupom inválido")).toBe("Cupom inválido");
  });
});

describe("cart added feedback", () => {
  it("reaches listeners and stops after unsubscribing", () => {
    const heard: string[] = [];
    const stop = subscribeCartAdded((message) => heard.push(message));
    announceCartAdded(cartAddedMessage(1, "X-Burguer"));
    announceCartAdded(cartAddedMessage(2, "Batata"));
    stop();
    announceCartAdded("ignored");
    expect(heard).toEqual(["X-Burguer foi para a sacola.", "2 × Batata foram para a sacola."]);
  });
});

describe("order tracking refresh", () => {
  it("is fast while the order moves and stops when it ends", () => {
    expect(trackRefreshMs("Pendente")).toBe(2500);
    expect(trackRefreshMs("A caminho")).toBe(2500);
    expect(trackRefreshMs(undefined)).toBe(5000);
    expect(trackRefreshMs("Entregue")).toBe(false);
    expect(trackRefreshMs("Cancelado")).toBe(false);
  });
});
