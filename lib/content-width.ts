/**
 * One content width for tablets and computers (QA R2-79).
 *
 * Phones keep filling the screen. A window whose shortest side is at least
 * 600 (Android's "sw600dp" tablet line: tablets and computers, never a phone,
 * not even on its side) gets one centered column, the same on every screen.
 */
export const CONTENT_MAX_WIDTH = 600;
/** The merchant panel runs on counter tablets: a little wider than the customer column. */
export const SELLER_MAX_WIDTH = 760;
/** The customer tabs keep their phone column on phones (and phones on their side). */
export const PHONE_COLUMN_WIDTH = 430;

type WindowSize = { width: number; height: number };

/** Tablets and computers: the shortest side is at least 600. */
export function isWideWindow({ width, height }: WindowSize) {
  return Math.min(width, height) >= 600;
}

/** The column width for this window, or `phone` (no limit by default) on phones. */
export function contentMaxWidth(size: WindowSize, phone?: number) {
  return isWideWindow(size) ? CONTENT_MAX_WIDTH : phone;
}

/**
 * The column a `Page` gets at this route: the admin is a desk tool and keeps
 * the whole window; the merchant screens use the counter-tablet width.
 */
export function pageMaxWidth(size: WindowSize, pathname: string | null | undefined) {
  if (!isWideWindow(size)) return undefined;
  const path = pathname ?? "";
  if (path === "/admin" || path.startsWith("/admin/")) return undefined;
  if (path === "/seller" || path.startsWith("/seller/")) return SELLER_MAX_WIDTH;
  return CONTENT_MAX_WIDTH;
}

/** Space on each side of a centered column (0 when the window is narrower). */
export function sideGutter(windowWidth: number, maxWidth: number | undefined) {
  if (!maxWidth) return 0;
  return Math.max(0, Math.round((windowWidth - maxWidth) / 2));
}
