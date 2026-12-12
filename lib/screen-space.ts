const ANDROID_UNREPORTED_NAV = 48;
const ANDROID_GAP = 16;
const OTHER_GAP = 8;

/**
 * Space between the screen edge and a floating control.
 * Uses the real system inset, with a 3-button fallback when Android reports none,
 * plus a gap so the control does not sit on the system buttons.
 */
export function bottomSafeInset(inset: number, os: string) {
  const reported = Number.isFinite(inset) ? Math.max(0, inset) : 0;
  const system =
    os === "android" && reported < 16 ? ANDROID_UNREPORTED_NAV : reported;
  const gap = os === "android" ? ANDROID_GAP : OTHER_GAP;
  return system + gap;
}

export const TAB_BAR_HEIGHT = 78;

export function scrollPaddingForFloatingBar(inset: number, os: string) {
  return TAB_BAR_HEIGHT + bottomSafeInset(inset, os) + 40;
}

/** Largest multiplier a tab-bar label follows from the system font size. */
export const DOCK_LABEL_MAX_SCALE = 1.2;

/**
 * Font size for the labels of a bottom tab bar, or null to show icons only.
 * With large text or display zoom the bar has less room per tab: labels first
 * shrink (down to 10), then drop to icon-only (each tab keeps its spoken name)
 * so no tab is pushed off screen or cut ("Perf…").
 */
export function dockLabelSize({
  width,
  fontScale = 1,
  labels,
  sideSpace,
  itemPadding = 8,
  baseSize = 12,
  charWidth = 0.6,
}: {
  /** Window width in dp. */
  width: number;
  fontScale?: number;
  labels: string[];
  /** Bar margins and inner padding, both sides together. */
  sideSpace: number;
  /** Horizontal padding inside each tab, both sides together. */
  itemPadding?: number;
  baseSize?: number;
  /** Average character width of the label font, in em. */
  charWidth?: number;
}): number | null {
  if (!labels.length) return baseSize;
  const perItem = (width - sideSpace) / labels.length - itemPadding;
  const longest = Math.max(...labels.map((label) => label.length));
  const scale = Math.min(Math.max(fontScale, 1), DOCK_LABEL_MAX_SCALE);
  for (let size = baseSize; size >= 10; size -= 1) {
    if (longest * size * scale * charWidth + 4 <= perItem) return size;
  }
  return null;
}

/** Narrowest tab a bar may have: Play's 48dp touch target plus a little air. */
const MIN_DOCK_TAB = 52;

/**
 * How a floating tab bar fits the window: when its side margins would leave a
 * tab narrower than MIN_DOCK_TAB (small phone, display zoom) the bar runs edge
 * to edge, and the label size is worked out for that width.
 */
export function dockLayout(options: Parameters<typeof dockLabelSize>[0]) {
  const edge = (options.width - options.sideSpace) / Math.max(1, options.labels.length) < MIN_DOCK_TAB;
  return { edge, labelSize: dockLabelSize(edge ? { ...options, sideSpace: 0 } : options) };
}

export function scrollPaddingForScreenEnd(inset: number, os: string) {
  return 28 + bottomSafeInset(inset, os);
}
