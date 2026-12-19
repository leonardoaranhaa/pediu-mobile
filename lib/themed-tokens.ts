import { useMemo } from "react";
import { activeThemeVersion, getActiveTheme } from "@/lib/active-theme";
import { useAppPreferences } from "@/lib/app-preferences";
import { placeholderColor, type AppTheme } from "@/lib/app-preferences-core";
import { PEDIU_TOKENS } from "@/lib/pediu-tokens";

type Base = typeof PEDIU_TOKENS;
export type ThemedTokens = { [K in keyof Base]: Base[K] extends string ? string : Base[K] };

/**
 * PEDIU_TOKENS with the colors of the active theme (classic, ocean or sunset,
 * light or dark). Screens built on the fixed tokens kept light-theme text and
 * white surfaces in dark mode, so text vanished on the dark canvas. Fonts,
 * radius and brand-fixed colors (error, success, white for text on red) stay.
 */
export function themedTokens(theme: AppTheme): ThemedTokens {
  return {
    ...PEDIU_TOKENS,
    primary: theme.primary,
    primaryFg: theme.onPrimary,
    primarySoft: theme.primarySoft,
    ink: theme.deep,
    inkDeep: theme.deep,
    canvas: theme.canvas,
    canvasDeep: theme.iconBackground,
    surface: theme.card,
    surface2: theme.card,
    surfaceElevated: theme.card,
    surfaceMuted: theme.iconBackground,
    text: theme.text,
    muted: theme.muted,
    subtle: theme.muted,
    placeholder: placeholderColor(theme),
    line: theme.line,
    accent: theme.highlight,
    accentFg: theme.highlightText,
    inkFg: theme.onDeep,
    error: theme.danger,
    success: theme.success,
  };
}

export function useThemedTokens(): ThemedTokens {
  const { theme } = useAppPreferences();
  return useMemo(() => themedTokens(theme), [theme]);
}

let cached: { version: number; tokens: ThemedTokens } | null = null;

/**
 * PEDIU_TOKENS that follow the active theme at render time, for screens and
 * components that read tokens outside a hook (`const T = THEMED_TOKENS`).
 * Text on a primary background uses `primaryFg`; surfaces use `surface`.
 */
export const THEMED_TOKENS: ThemedTokens = new Proxy(PEDIU_TOKENS as unknown as ThemedTokens, {
  get(base, key: string) {
    const theme = getActiveTheme();
    if (!theme) return base[key as keyof ThemedTokens];
    const version = activeThemeVersion();
    if (!cached || cached.version !== version) cached = { version, tokens: themedTokens(theme) };
    return cached.tokens[key as keyof ThemedTokens];
  },
});
