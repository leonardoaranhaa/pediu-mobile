export const MERCHANT_CATEGORY_SUGGESTIONS = [
  "Lanches",
  "Pizza",
  "Açaí",
  "Doces",
  "Brasileira",
  "Saudável",
] as const;

export const MARKET_CATEGORY_SUGGESTIONS = [
  "Hortifruti",
  "Mercearia",
  "Bebidas",
  "Frios e laticínios",
  "Limpeza",
  "Higiene",
] as const;

export const SEARCH_QUICK_CATEGORIES = [
  "Flash",
  "Pizza",
  "Lanches",
  "Açaí",
  "Hortifruti",
] as const;

export const catalogPlaceholder = {
  productName: "Ex.: Banana prata ou Combo X-Bacon",
  marketName: "Ex.: Banana prata, arroz ou leite",
  category: "Escolha uma categoria ou digite outra",
  description: "Ex.: ingredientes, tamanho, marca ou cuidados",
  price: "Ex.: 35,00",
} as const;

function folded(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

const CATEGORY_EMOJI: [RegExp, string][] = [
  [/doce|sobremesa|bolo|torta|confeit|brigadeiro|chocolate/, "🍰"],
  [/acai|sorvete|gelad/, "🍧"],
  [/lanche|hamburg|burger|sanduiche|hot ?dog/, "🍔"],
  [/pizza/, "🍕"],
  [/bebida|suco|refri|cerveja/, "🥤"],
  [/hortifruti|fruta|verdura|legume/, "🥬"],
  [/servico/, "🛠️"],
];

/**
 * The stand-in picture of a product without a photo, by its category: the
 * cake only for sweets, not for fries or a pizza (QA R3-14).
 */
export function productEmoji(category: string | null | undefined, storeKind?: string | null) {
  const key = folded(category);
  const match = CATEGORY_EMOJI.find(([pattern]) => pattern.test(key));
  if (match) return match[1];
  if (storeKind === "market") return "🛒";
  if (storeKind === "service") return "🛠️";
  return "🍽️";
}

/**
 * The icon drawn for a product without a photo: a basket in a market and a
 * leaf for produce, not the fork and knife of a restaurant (QA R3-37).
 */
export function productIconName(
  category: string | null | undefined,
  storeKind?: string | null,
): "eco" | "shopping-basket" | "build" | "restaurant" {
  if (/hortifruti|fruta|verdura|legume/.test(folded(category))) return "eco";
  if (storeKind === "market") return "shopping-basket";
  if (storeKind === "service") return "build";
  return "restaurant";
}

/**
 * The category a new product starts with: the one the store uses most, so a
 * burger place does not get "Doces" (QA R3-14). Empty when the store has no
 * product yet, so the owner picks one instead of keeping a wrong guess.
 */
export function defaultProductCategory(products: readonly { category?: string | null }[] | undefined) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const product of products ?? []) {
    const label = product.category?.trim();
    if (!label) continue;
    const key = folded(label);
    const entry = counts.get(key) ?? { label, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  let best: { label: string; count: number } | undefined;
  for (const entry of counts.values()) if (!best || entry.count > best.count) best = entry;
  return best?.label ?? "";
}
