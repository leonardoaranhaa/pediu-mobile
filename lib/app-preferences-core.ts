export type AppThemeId = "classic" | "ocean" | "sunset";
export type AppMascotStyle = "classic" | "ocean" | "sunset";
export type AppColorScheme = "light" | "dark";
export type MascotMomentReaction =
  | "idle"
  | "hungry"
  | "happy"
  | "full"
  | "sleepy"
  | "avoid"
  | "curious"
  | "celebrate";

export type MascotMoment = {
  reaction: MascotMomentReaction;
  key: number;
};

export type AppCustomization = {
  mascotStyle: AppMascotStyle;
  mascotEnabled: boolean;
  motionEnabled: boolean;
  showHints: boolean;
  smartHomeEnabled: boolean;
  analyticsEnabled: boolean;
  locationEnabled: boolean;
  diagnosticsEnabled: boolean;
};

export type AppTheme = {
  id: AppThemeId;
  label: string;
  tagline: string;
  primary: string;
  /** Text and icons drawn on a `primary` background (buttons, bars, badges). */
  onPrimary: string;
  primarySoft: string;
  canvas: string;
  ink: string;
  text: string;
  muted: string;
  line: string;
  card: string;
  deep: string;
  onDeep: string;
  highlight: string;
  highlightText: string;
  iconBackground: string;
  /** Errors and destructive actions: red in every theme, readable on card and canvas. */
  danger: string;
  /** Confirmations ("Aberta", "Entregue"), readable on card and canvas. */
  success: string;
  /** Warm tinted box for notes and fees (peach in light mode); text and muted stay readable on it. */
  tint: string;
};

export const APP_THEMES: AppTheme[] = [
  {
    id: "classic",
    label: "Clássico",
    tagline: "Vermelho vivo, calor local e muita atitude",
    primary: "#DA0C28",
    onPrimary: "#FFFFFF",
    primarySoft: "#FFEDED",
    canvas: "#F7F6F4",
    ink: "#111111",
    text: "#1A120C",
    muted: "#5F6368",
    line: "#E9DED3",
    card: "#FFFFFF",
    deep: "#111111",
    onDeep: "#FFFDF9",
    highlight: "#FFC400",
    highlightText: "#1A120C",
    iconBackground: "#FFEDED",
    danger: "#C81E1E",
    success: "#0B7A51",
    tint: "#FFF0D7",
  },
  {
    id: "ocean",
    label: "Onda local",
    tagline: "Fresco, confiante e vibrante",
    primary: "#00787F",
    onPrimary: "#FFFFFF",
    primarySoft: "#E2F7F5",
    canvas: "#F1FBFA",
    ink: "#073B4C",
    text: "#12343B",
    muted: "#4E6B70",
    line: "#D8ECEB",
    card: "#FFFFFF",
    deep: "#073B4C",
    onDeep: "#FFFFFF",
    highlight: "#7BDFF2",
    highlightText: "#073B4C",
    iconBackground: "#E2F7F5",
    danger: "#C81E1E",
    success: "#0B7A51",
    tint: "#FFF0D7",
  },
  {
    id: "sunset",
    label: "Pôr do sol",
    tagline: "Criativo, doce e compartilhável",
    primary: "#CC2D66",
    onPrimary: "#FFFFFF",
    primarySoft: "#FFF0F5",
    canvas: "#FFF8FC",
    ink: "#44213B",
    text: "#382332",
    muted: "#7A5C72",
    line: "#F2DDE8",
    card: "#FFFFFF",
    deep: "#44213B",
    onDeep: "#FFF8FC",
    highlight: "#FFCB77",
    highlightText: "#44213B",
    iconBackground: "#FFF0F5",
    danger: "#C81E1E",
    success: "#0B7A51",
    tint: "#FFF0D7",
  },
];

const DARK_THEME_OVERRIDES: Record<
  AppThemeId,
  Omit<
    AppTheme,
    "id" | "label" | "tagline" | "primary" | "highlight"
  > & {
    primary: string;
    highlight: string;
  }
> = {
  classic: {
    primary: "#FF6377",
    onPrimary: "#1A120C",
    primarySoft: "#4A2026",
    canvas: "#1A120C",
    ink: "#FFF4E8",
    text: "#FFF4E8",
    muted: "#CDBFB4",
    line: "#5A493D",
    card: "#2B2018",
    deep: "#100B08",
    onDeep: "#FFF4E8",
    highlight: "#FFD85C",
    highlightText: "#2B2018",
    iconBackground: "#4A2026",
    danger: "#FF8A80",
    success: "#5FD39A",
    tint: "#3A2A1C",
  },
  ocean: {
    primary: "#4FD1D9",
    onPrimary: "#06282C",
    primarySoft: "#163C41",
    canvas: "#071C20",
    ink: "#E9FFFF",
    text: "#E9FFFF",
    muted: "#A7C7C9",
    line: "#31575C",
    card: "#102D32",
    deep: "#061418",
    onDeep: "#E9FFFF",
    highlight: "#9BEAF0",
    highlightText: "#073B4C",
    iconBackground: "#163C41",
    danger: "#FF8A80",
    success: "#5FD39A",
    tint: "#173A3F",
  },
  sunset: {
    primary: "#FF7DA5",
    onPrimary: "#2A0D1B",
    primarySoft: "#4C2435",
    canvas: "#21101A",
    ink: "#FFF0F6",
    text: "#FFF0F6",
    muted: "#D2A9B8",
    line: "#593547",
    card: "#321A26",
    deep: "#190C13",
    onDeep: "#FFF0F6",
    highlight: "#FFD38D",
    highlightText: "#44213B",
    iconBackground: "#4C2435",
    danger: "#FF8A80",
    success: "#5FD39A",
    tint: "#43242F",
  },
};

export const DEFAULT_CUSTOMIZATION: AppCustomization = {
  mascotStyle: "classic",
  mascotEnabled: true,
  motionEnabled: true,
  showHints: true,
  smartHomeEnabled: true,
  analyticsEnabled: true,
  locationEnabled: false,
  diagnosticsEnabled: false,
};

export function themeForMode(
  theme: AppTheme,
  mode: AppColorScheme,
): AppTheme {
  if (mode === "light") return theme;
  const overrides = DARK_THEME_OVERRIDES[theme.id];
  return {
    ...theme,
    ...overrides,
  };
}

export function normalizeCustomization(value: unknown): AppCustomization {
  if (!value || typeof value !== "object") return DEFAULT_CUSTOMIZATION;
  const candidate = value as Partial<AppCustomization>;
  return {
    mascotStyle:
      candidate.mascotStyle === "classic" ||
      candidate.mascotStyle === "ocean" ||
      candidate.mascotStyle === "sunset"
        ? candidate.mascotStyle
        : DEFAULT_CUSTOMIZATION.mascotStyle,
    mascotEnabled: candidate.mascotEnabled !== false,
    motionEnabled: candidate.motionEnabled !== false,
    showHints: candidate.showHints !== false,
    smartHomeEnabled: candidate.smartHomeEnabled !== false,
    analyticsEnabled: candidate.analyticsEnabled !== false,
    locationEnabled: candidate.locationEnabled === true,
    diagnosticsEnabled: candidate.diagnosticsEnabled === true,
  };
}

/**
 * Which palette to use when an account signs in on this device. The first time
 * an account signs in here, a palette the visitor picked (anything but the
 * default) is carried into the account while the account still has the
 * default, so the choice made before signing up is not lost. Otherwise the
 * account's saved palette wins, then the one remembered on this device.
 */
export function themeOnSignIn(input: {
  account: string | null | undefined;
  visitor: string | null | undefined;
  rememberedForAccount: string | null | undefined;
}): { themeId: AppThemeId | undefined; saveToAccount: boolean } {
  const account = isAppThemeId(input.account) ? input.account : undefined;
  const visitor = isAppThemeId(input.visitor) ? input.visitor : undefined;
  const remembered = isAppThemeId(input.rememberedForAccount)
    ? input.rememberedForAccount
    : undefined;
  if (
    !remembered &&
    visitor &&
    visitor !== "classic" &&
    (!account || account === "classic")
  ) {
    return { themeId: visitor, saveToAccount: true };
  }
  return { themeId: account ?? remembered, saveToAccount: false };
}

export function isAppThemeId(
  value: string | null | undefined,
): value is AppThemeId {
  return value === "classic" || value === "ocean" || value === "sunset";
}

function hexChannels(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
}

function relativeLuminance(hex: string) {
  const [r, g, b] = hexChannels(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two #RRGGBB colors. */
export function contrastRatio(a: string, b: string) {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** True for the dark variant of a palette (its canvas is closer to black than to white). */
export function isDarkTheme(theme: Pick<AppTheme, "canvas">) {
  return contrastRatio(theme.canvas, "#FFFFFF") > contrastRatio(theme.canvas, "#000000");
}

/**
 * The palette of a mascot style. "classic" (Pediu original) follows the app's
 * palette; the other styles dress the mascot in their own palette, in the
 * current light or dark mode, so the choice changes more than the scarf.
 */
export function mascotPalette(theme: AppTheme, styleId: AppMascotStyle): AppTheme {
  if (styleId === "classic" || styleId === theme.id) return theme;
  const base = APP_THEMES.find((item) => item.id === styleId);
  if (!base) return theme;
  return themeForMode(base, isDarkTheme(theme) ? "dark" : "light");
}

/** Body, face, features and scarf colors of the mascot for a style. */
export function mascotColors(theme: AppTheme, styleId: AppMascotStyle) {
  const palette = mascotPalette(theme, styleId);
  return {
    body: palette.primary,
    face: palette.highlight,
    // Eyes and mouth sit on the light face: its own text color keeps them visible in dark mode too.
    ink: palette.highlightText,
    scarf: palette.highlight,
  };
}

/** "#RRGGBB" as an rgba() string with the given opacity. */
export function withAlpha(hex: string, alpha: number) {
  const [r, g, b] = hexChannels(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function mixHex(from: string, to: string, amount: number) {
  const a = hexChannels(from);
  const b = hexChannels(to);
  const mixed = a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount).toString(16).padStart(2, "0"));
  return `#${mixed.join("").toUpperCase()}`;
}

const placeholderCache = new Map<string, string>();

/**
 * Hint text inside empty inputs. The muted text color read like a typed value
 * (above all in dark mode), so the hint is muted pulled toward the canvas: the
 * faintest mix that still keeps 3:1 against both the canvas and the card.
 */
export function placeholderColor(theme: Pick<AppTheme, "muted" | "canvas" | "card">) {
  const key = `${theme.muted}|${theme.canvas}|${theme.card}`;
  const cached = placeholderCache.get(key);
  if (cached) return cached;
  let color = theme.muted;
  for (let step = 12; step > 0; step -= 1) {
    const candidate = mixHex(theme.muted, theme.canvas, step * 0.05);
    if (contrastRatio(candidate, theme.canvas) >= 3 && contrastRatio(candidate, theme.card) >= 3) {
      color = candidate;
      break;
    }
  }
  placeholderCache.set(key, color);
  return color;
}
