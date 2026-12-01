import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  platform: { OS: "web" as string },
  alert: vi.fn(),
}));

vi.mock("react-native", () => ({
  Platform: native.platform,
  Alert: { alert: native.alert },
}));

import { confirmAction, confirmSignOut, showMessage } from "../lib/confirm";

type AlertButton = { text: string; style?: string; onPress?: () => void };

beforeEach(() => {
  native.platform.OS = "web";
  native.alert.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("confirmAction on the web", () => {
  it("asks with the browser dialog and resolves true when confirmed", async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("window", { confirm });

    await expect(
      confirmAction({
        title: "Excluir sua conta?",
        message: "A conta sai do Pediu.",
        confirmText: "Excluir",
        destructive: true,
      }),
    ).resolves.toBe(true);
    expect(confirm).toHaveBeenCalledWith("Excluir sua conta?\n\nA conta sai do Pediu.");
    expect(native.alert).not.toHaveBeenCalled();
  });

  it("resolves false when the person cancels", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("window", { confirm });

    await expect(confirmAction({ title: "Cancelar pedido?" })).resolves.toBe(false);
    expect(confirm).toHaveBeenCalledWith("Cancelar pedido?");
  });

  it("does nothing and resolves false where there is no window", async () => {
    expect(typeof window).toBe("undefined");
    await expect(confirmAction({ title: "Sair da conta?" })).resolves.toBe(false);
    expect(native.alert).not.toHaveBeenCalled();
  });

  it("signs out only after the browser confirms", async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("window", { confirm });

    await expect(confirmSignOut()).resolves.toBe(true);
    expect(confirm).toHaveBeenCalledWith(
      "Sair da conta?\n\nVocê volta para a tela de entrada.",
    );
  });

  it("shows plain messages with the browser alert", () => {
    const alert = vi.fn();
    vi.stubGlobal("window", { alert });

    showMessage({ title: "Endereço", message: "Capture sua localização antes de salvar." });
    expect(alert).toHaveBeenCalledWith("Endereço\n\nCapture sua localização antes de salvar.");
    expect(native.alert).not.toHaveBeenCalled();
  });
});

describe("confirmAction on phones", () => {
  it("shows a cancel and a confirm button and resolves with the one tapped", async () => {
    native.platform.OS = "android";
    const answer = confirmAction({
      title: "Cancelar pedido?",
      message: "Dá para cancelar enquanto a loja ainda não começou a preparar.",
      confirmText: "Cancelar pedido",
      cancelText: "Manter pedido",
      destructive: true,
    });

    const [title, message, buttons] = native.alert.mock.calls[0] as [string, string, AlertButton[]];
    expect(title).toBe("Cancelar pedido?");
    expect(message).toContain("loja ainda não começou");
    expect(buttons.map(({ text, style }) => [text, style])).toEqual([
      ["Manter pedido", "cancel"],
      ["Cancelar pedido", "destructive"],
    ]);
    buttons[1].onPress?.();
    await expect(answer).resolves.toBe(true);
  });

  it("treats closing the dialog as a cancel", async () => {
    native.platform.OS = "android";
    const answer = confirmAction({ title: "Sair do pedido?" });

    const options = native.alert.mock.calls[0]?.[3] as { onDismiss?: () => void };
    options.onDismiss?.();
    await expect(answer).resolves.toBe(false);
  });
});

const ROOT = process.cwd();

function sourceFiles(dir: string): string[] {
  return (readdirSync(path.join(ROOT, dir), { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))
    .map((file) => path.join(dir, file));
}

/** Every Alert.alert(...) call in a source file, with its arguments. */
function alertCalls(source: string): string[] {
  const calls: string[] = [];
  let start = source.indexOf("Alert.alert(");
  while (start !== -1) {
    let depth = 0;
    let quote: string | null = null;
    let end = start + "Alert.alert".length;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (quote) {
        if (char === "\\") end += 1;
        else if (char === quote) quote = null;
      } else if (char === '"' || char === "'" || char === "`") quote = char;
      else if (char === "(") depth += 1;
      else if (char === ")" && --depth === 0) break;
    }
    calls.push(source.slice(start, end + 1));
    start = source.indexOf("Alert.alert(", end);
  }
  return calls;
}

describe("dialogs that wait for an answer", () => {
  it("finds the button callbacks of an Alert.alert call", () => {
    const calls = alertCalls(
      'Alert.alert("Sair?", `Até (já)`, [{ text: "Sair", onPress: () => go("x)") }]);\nAlert.alert("Salvo", "Ok.");',
    );
    expect(calls).toHaveLength(2);
    expect(calls[0]).toContain("onPress");
    expect(calls[1]).toBe('Alert.alert("Salvo", "Ok.")');
  });

  it("go through confirmAction, since Alert.alert buttons never run on the web", () => {
    // Files allowed to keep Alert.alert buttons for now: none left.
    const pending = new Set<string>();
    const files = [...sourceFiles("app"), ...sourceFiles("components")];
    expect(files).toContain("components/profile-home.tsx");
    expect(files).toContain("app/(tabs)/index.tsx");
    expect(files).toContain("app/courier/index.tsx");
    const offenders = files
      .filter((file) => !pending.has(file))
      .filter((file) =>
        alertCalls(readFileSync(path.join(ROOT, file), "utf8")).some((call) =>
          call.includes("onPress"),
        ),
      );
    expect(offenders).toEqual([]);
  });
});
