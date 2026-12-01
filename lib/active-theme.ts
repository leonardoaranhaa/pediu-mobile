import type { AppTheme } from "@/lib/app-preferences-core";

/**
 * The theme the app is drawing right now, for module-level styles that
 * cannot call a hook (the shared `s` and `PEDIU` in components/pediu-page).
 * AppPreferencesProvider sets it while it renders, before its children do.
 */
let active: AppTheme | null = null;
let version = 0;

export function setActiveTheme(theme: AppTheme) {
  if (theme !== active) {
    active = theme;
    version += 1;
  }
}

export function getActiveTheme(): AppTheme | null {
  return active;
}

/** Changes every time the theme does; lets callers cache derived styles. */
export function activeThemeVersion() {
  return version;
}
