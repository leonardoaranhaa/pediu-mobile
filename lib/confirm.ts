import { Alert, Platform } from "react-native";

/**
 * Alert.alert does nothing on react-native-web: its buttons never show and
 * their callbacks never run. These helpers keep the native dialog on phones
 * and use the browser's own dialog on the web.
 */

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  /** Shows the confirm button as destructive on iOS. */
  destructive?: boolean;
};

function browserText(title: string, message?: string) {
  return message ? `${title}\n\n${message}` : title;
}

/** Asks before an action. Resolves true only when the person confirms. */
export function confirmAction({
  title,
  message,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === "web") {
    // No window while rendering on the server: nothing to ask, nothing done.
    if (typeof window === "undefined" || typeof window.confirm !== "function")
      return Promise.resolve(false);
    return Promise.resolve(window.confirm(browserText(title, message)));
  }
  return new Promise((resolve) => {
    let settled = false;
    const settle = (confirmed: boolean) => {
      if (settled) return;
      settled = true;
      resolve(confirmed);
    };
    Alert.alert(
      title,
      message,
      [
        { text: cancelText, style: "cancel", onPress: () => settle(false) },
        {
          text: confirmText,
          style: destructive ? "destructive" : "default",
          onPress: () => settle(true),
        },
      ],
      // Android: tapping outside or Back closes it as a cancel.
      { cancelable: true, onDismiss: () => settle(false) },
    );
  });
}

/** The same question wherever the account can be signed out. */
export function confirmSignOut(): Promise<boolean> {
  return confirmAction({
    title: "Sair da conta?",
    message: "Você volta para a tela de entrada.",
    confirmText: "Sair",
    cancelText: "Continuar conectado",
    destructive: true,
  });
}

/** Shows a message with a single OK button, on phones and on the web. */
export function showMessage({ title, message }: { title: string; message?: string }) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && typeof window.alert === "function")
      window.alert(browserText(title, message));
    return;
  }
  Alert.alert(title, message);
}
