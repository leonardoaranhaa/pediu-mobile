import { useMemo } from "react";
import { useAppPreferences } from "@/lib/app-preferences";
import { PEDIU_TOKENS } from "@/lib/pediu-tokens";

type Base = typeof PEDIU_TOKENS;
export type ThemedTokens = { [K in keyof Base]: Base[K] extends string ? string : Base[K] };

/**
 * PEDIU_TOKENS with the colors of the active theme (classic, ocean or sunset,
 * light or dark). Screens built on the fixed tokens kept light-theme text and
 * white surfaces in dark mode, so text vanished on the dark canvas. Fonts,
 * radius and brand-fixed colors (error, success, white for text on red) stay.
 */
export function themedTokens(theme: ReturnType<typeof useAppPreferences>["theme"]): ThemedTokens {
  return {
    ...PEDIU_TOKENS,
    primary: theme.primary,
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
    line: theme.line,
    accent: theme.highlight,
    accentFg: theme.highlightText,
  };
}

export function useThemedTokens(): ThemedTokens {
  const { theme } = useAppPreferences();
  return useMemo(() => themedTokens(theme), [theme]);
}
