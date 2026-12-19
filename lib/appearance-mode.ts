/** How the app picks light or dark: follow the phone, or a fixed choice. */
export type AppearanceMode = "system" | "light" | "dark";

export const APPEARANCE_MODES: AppearanceMode[] = ["system", "light", "dark"];

/** Anything stored that is not an explicit light/dark choice means "follow the phone". */
export function normalizeAppearanceMode(value: unknown): AppearanceMode {
  return value === "light" || value === "dark" ? value : "system";
}

/** The scheme actually drawn for a mode, given what the phone reports. */
export function resolveColorScheme(
  mode: AppearanceMode,
  system: string | null | undefined,
): "light" | "dark" {
  if (mode !== "system") return mode;
  return system === "dark" ? "dark" : "light";
}
