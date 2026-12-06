import { StyleSheet } from "react-native";
import { activeThemeVersion } from "@/lib/active-theme";

/**
 * A StyleSheet whose colors follow the active theme. A module-level
 * `StyleSheet.create({ color: PEDIU.ink })` is evaluated once at import, before
 * any theme is known, so it keeps light-mode colors forever. This takes a
 * factory instead and re-runs it whenever the theme (palette or light/dark)
 * changes, so `PEDIU.*`, `THEMED_TOKENS.*` and `getActiveTheme()` read inside it
 * resolve to the colors on screen:
 *
 *   const styles = themedStyleSheet(() => ({ title: { color: PEDIU.ink } }));
 */
export function themedStyleSheet<T extends StyleSheet.NamedStyles<T>>(
  factory: () => T & StyleSheet.NamedStyles<any>,
): T {
  let cached: { version: number; styles: T } | null = null;
  const resolve = () => {
    const version = activeThemeVersion();
    if (!cached || cached.version !== version) cached = { version, styles: StyleSheet.create(factory()) };
    return cached.styles;
  };
  return new Proxy({} as T, {
    get: (_target, key) => resolve()[key as keyof T],
    has: (_target, key) => key in resolve(),
    ownKeys: () => Reflect.ownKeys(resolve()),
    getOwnPropertyDescriptor: (_target, key) => {
      const styles = resolve();
      return key in styles
        ? { configurable: true, enumerable: true, writable: false, value: styles[key as keyof T] }
        : undefined;
    },
  });
}
