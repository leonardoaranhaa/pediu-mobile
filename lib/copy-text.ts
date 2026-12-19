import { Platform } from "react-native";

/**
 * Copies text on the web. Tries the Clipboard API first and, where the browser
 * refuses it (no permission, page not served over HTTPS), the older
 * selection + copy command. Resolves false when neither worked, so the screen
 * can say how to copy by hand (QA R2-70). The app has no native clipboard
 * module: on a phone this resolves false at once.
 */
export async function copyText(text: string): Promise<boolean> {
  if (Platform.OS !== "web" || typeof document === "undefined") return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection copy.
  }
  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    field.style.left = "-9999px";
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(field);
    return copied;
  } catch {
    return false;
  }
}

/** Whether a copy button makes sense here (the web); phones copy by long-press. */
export function canCopyText(): boolean {
  return Platform.OS === "web" && typeof document !== "undefined";
}
