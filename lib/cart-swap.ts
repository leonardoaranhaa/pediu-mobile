import { confirmAction } from "./confirm";

type AddResult = {
  ok: boolean;
  error?: string;
  conflict?: { storeName: string; itemCount?: number; subtotal?: number };
};

/** "3 itens de Loja X (R$ 45,00)": how much the swap empties (QA R3-36). */
export function bagSwapLossText(conflict: { storeName: string; itemCount?: number; subtotal?: number }) {
  const count = conflict.itemCount;
  const items = count ? `${count === 1 ? "1 item" : `${count} itens`} de ${conflict.storeName}` : `itens de ${conflict.storeName}`;
  const total =
    conflict.subtotal && conflict.subtotal > 0
      ? ` (R$\u00a0${conflict.subtotal.toFixed(2).replace(".", ",")})`
      : "";
  return `${items}${total}`;
}

/**
 * Adds an item and, when the bag holds another store's items, asks whether to
 * empty the bag and add this one instead of only refusing (R2-23). Resolves
 * with the final result; `cancelled` when the customer keeps the bag.
 */
export async function addOrOfferBagSwap(
  add: (options?: { replaceCart?: boolean }) => AddResult,
  productName: string,
): Promise<AddResult & { cancelled?: boolean; swapped?: boolean }> {
  const first = add();
  if (first.ok || !first.conflict) return first;
  const swap = await confirmAction({
    title: "Trocar a sacola?",
    message: `Sua sacola tem ${bagSwapLossText(first.conflict)}, e cada pedido é de uma loja só. Esvaziar a sacola e adicionar ${productName}? Dá para desfazer na sacola logo depois.`,
    confirmText: "Esvaziar e adicionar",
    cancelText: "Manter minha sacola",
    destructive: true,
  });
  if (!swap) return { ...first, cancelled: true };
  return { ...add({ replaceCart: true }), swapped: true };
}
