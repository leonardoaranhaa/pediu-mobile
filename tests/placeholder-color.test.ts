import { describe, expect, it } from "vitest";
import { APP_THEMES, contrastRatio, placeholderColor, themeForMode } from "../lib/app-preferences-core";

// Hints inside empty inputs must read as hints, not as typed values, and stay legible.
describe("placeholderColor", () => {
  for (const base of APP_THEMES) {
    for (const mode of ["light", "dark"] as const) {
      it(`${base.id}/${mode}: fainter than muted text, still 3:1 on canvas and card`, () => {
        const theme = themeForMode(base, mode);
        const hint = placeholderColor(theme);
        const hintRatio = contrastRatio(hint, theme.canvas);
        expect(hintRatio).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(hint, theme.card)).toBeGreaterThanOrEqual(3);
        // Typed values use the ink color; the hint must sit clearly below both ink and muted.
        expect(hintRatio).toBeLessThan(contrastRatio(theme.muted, theme.canvas) * 0.8);
        expect(hintRatio).toBeLessThan(contrastRatio(theme.ink, theme.canvas) * 0.6);
      });
    }
  }
});
