import { describe, expect, it } from "vitest";
import { APP_THEMES, themeForMode, type AppTheme } from "../lib/app-preferences-core";

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string) {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const channel = parseInt(value.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// Text token on surface token: every pair the screens draw normal-size text with.
const PAIRS: [keyof AppTheme, keyof AppTheme][] = [
  ["text", "canvas"],
  ["text", "card"],
  ["muted", "canvas"],
  ["muted", "card"],
  ["muted", "iconBackground"],
  ["primary", "canvas"],
  ["primary", "card"],
  ["primary", "primarySoft"],
  ["onPrimary", "primary"],
  ["onPrimary", "danger"],
  ["onPrimary", "success"],
  ["onDeep", "deep"],
  ["highlightText", "highlight"],
  ["danger", "card"],
  ["danger", "canvas"],
  ["success", "card"],
  ["success", "canvas"],
  ["text", "tint"],
  ["muted", "tint"],
];

describe("theme palettes", () => {
  for (const base of APP_THEMES) {
    for (const mode of ["light", "dark"] as const) {
      it(`${base.id}/${mode} keeps normal text at 4.5:1 or more`, () => {
        const theme = themeForMode(base, mode);
        const failing = PAIRS.map(([fg, bg]) => ({
          pair: `${fg} on ${bg}`,
          ratio: Math.round(contrast(String(theme[fg]), String(theme[bg])) * 100) / 100,
        })).filter((row) => row.ratio < 4.5);
        expect(failing).toEqual([]);
      });
    }
  }
});
