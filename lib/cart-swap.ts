import { confirmAction } from "./confirm";

type AddResult = { ok: boolean; error?: string; conflict?: { storeName: string } };

/**
 * Adds an item and, when the bag holds another store's items, asks whether to
 * empty the bag and add this one instead of only refusing (R2-23). Resolves
 * with the final result; `cancelled` when the customer keeps the bag.
 */
export async function addOrOfferBagSwap(
  add: (options?: { replaceCart?: boolean }) => AddResult,
  productName: string,
): Promise<AddResult & { cancelled?: boolean }> {
  const first = add();
  if (first.ok || !first.conflict) return first;
  const swap = await confirmAction({
    title: "Trocar a sacola?",
    message: `Sua sacola tem itens de ${first.conflict.storeName}, e cada pedido é de uma loja só. Esvaziar a sacola e adicionar ${productName}?`,
    confirmText: "Esvaziar e adicionar",
    cancelText: "Manter minha sacola",
    destructive: true,
  });
  if (!swap) return { ...first, cancelled: true };
  return add({ replaceCart: true });
}
