import type { OptionSelection } from "@/lib/option-selection";

/**
 * What a visitor set up on a product (options and quantity) before being asked
 * to sign in, so the product screen shows it again when they come back (R2-86).
 * Kept in memory like the auth intent it travels with.
 */
export type ProductDraft = { selected: OptionSelection; quantity: number };

const drafts = new Map<number, ProductDraft>();

export function rememberProductDraft(productId: number, draft: ProductDraft) {
  drafts.set(productId, { selected: { ...draft.selected }, quantity: draft.quantity });
}

/** The saved draft for this product, removed once read. */
export function takeProductDraft(productId: number): ProductDraft | null {
  const draft = drafts.get(productId) ?? null;
  drafts.delete(productId);
  return draft;
}
