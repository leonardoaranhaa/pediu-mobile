/**
 * Accessibility state of tappable controls, shared by the app's Pressable
 * wrappers (components/pressable.tsx and PediuPressable). Kept free of React
 * Native imports so it can be unit-tested.
 */

const CHECKABLE_ROLES = new Set(["radio", "checkbox", "switch", "menuitemradio", "menuitemcheckbox"]);
const SELECTABLE_ROLES = new Set(["tab", "option", "row", "gridcell", "treeitem", "columnheader", "rowheader"]);

type CheckedValue = boolean | "mixed";

export type AccessibleStateInput = {
  accessibilityRole?: string | null;
  role?: string | null;
  accessibilityState?: {
    disabled?: boolean;
    selected?: boolean;
    checked?: CheckedValue;
    busy?: boolean;
    expanded?: boolean;
  } | null;
  "aria-checked"?: CheckedValue;
  "aria-selected"?: boolean;
  "aria-pressed"?: boolean | "mixed";
  "aria-disabled"?: boolean;
  "aria-expanded"?: boolean;
  "aria-busy"?: boolean;
};

/**
 * Spoken name of a row with a title and an explanation: a full stop between
 * them gives the screen reader a pause ("Meus pedidos. Acompanhe o que você
 * pediu"), instead of the two texts run together.
 */
export function rowAccessibilityLabel(title: string, subtitle?: string | null) {
  const head = title.trim();
  const tail = subtitle?.trim();
  if (!tail) return head;
  return /[.!?:;,]$/.test(head) ? `${head} ${tail}` : `${head}. ${tail}`;
}

/**
 * Makes a chosen option say so. A radio, checkbox or switch given only
 * `selected` is also `checked` (TalkBack and screen readers on the web read
 * "checked" for those roles). react-native-web ignores accessibilityState, so on
 * the web the state also goes out as aria-* attributes; a caller's own aria-*
 * prop always wins. Returns props to spread after the caller's, or null.
 */
export function accessibleStateProps(props: AccessibleStateInput, platform: string) {
  const state = props.accessibilityState;
  if (!state) return null;
  const role = String(props.role ?? props.accessibilityRole ?? "");
  const checkable = CHECKABLE_ROLES.has(role);
  const checked = state.checked ?? (checkable && state.selected != null ? state.selected : undefined);
  const out: Record<string, unknown> = {};
  if (checked !== undefined && checked !== state.checked) out.accessibilityState = { ...state, checked };
  if (platform === "web") {
    if (checked !== undefined && props["aria-checked"] === undefined) out["aria-checked"] = checked;
    // Checkable roles say "checked"; tabs and list options say "selected"; a
    // chosen chip or toggle button says "pressed" (aria-selected means nothing on a button).
    if (state.selected != null && !checkable) {
      if (SELECTABLE_ROLES.has(role)) {
        if (props["aria-selected"] === undefined) out["aria-selected"] = state.selected;
      } else if ((role === "" || role === "button" || role === "togglebutton") && props["aria-pressed"] === undefined) {
        out["aria-pressed"] = state.selected;
      }
    }
    if (state.disabled != null && props["aria-disabled"] === undefined) out["aria-disabled"] = state.disabled;
    if (state.expanded != null && props["aria-expanded"] === undefined) out["aria-expanded"] = state.expanded;
    if (state.busy != null && props["aria-busy"] === undefined) out["aria-busy"] = state.busy;
  }
  return Object.keys(out).length ? out : null;
}
