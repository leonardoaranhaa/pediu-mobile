import { useWindowDimensions } from "react-native";

/** System font scale above which text-heavy rows switch to their large-text layout. */
export const LARGE_TEXT_SCALE = 1.15;
/** Logical width below which the same happens: Display Zoom and browser zoom shrink the width instead of raising fontScale. */
export const LARGE_TEXT_MAX_WIDTH = 300;

/**
 * True when text is big relative to the screen: a large system font, or a
 * zoomed display that leaves under 300 logical pixels (iOS Display Zoom,
 * browser zoom), where fontScale stays at 1 (QA R3-46, R3-70, R4-08).
 */
export function isLargeText(width: number, fontScale: number) {
  return fontScale > LARGE_TEXT_SCALE || (width > 0 && width < LARGE_TEXT_MAX_WIDTH);
}

export function useLargeText() {
  const { width, fontScale } = useWindowDimensions();
  return isLargeText(width, fontScale);
}
