// Relative on purpose: vitest resolves this file without the "@/" alias.
import { formatCatalogPrice, normalizeSaleUnit, SALE_UNIT_LABELS } from "../shared/market-units";

export type StoreKind = "restaurant" | "market" | "service";

export type CartOption = {
  id: number;
  groupId: number;
  groupName: string;
  name: string;
  priceDelta: string;
};

export type CartProduct = {
  id: number;
  storeId: number;
  name: string;
  storeName: string;
  category: string;
  description?: string | null;
  price: string;
  deliveryFee: string;
  emoji?: string;
  storeKind?: StoreKind;
  flashEnabled?: boolean;
  saleUnit?: string | null;
  packSize?: string | number | null;
  options?: CartOption[];
};

export type CartItem = CartProduct & {
  quantity: number;
  note?: string;
};

/** "Ponto da carne: Ao ponto · Adicionais: Bacon, Ovo" */
export function cartOptionsLabel(options: CartOption[] | undefined) {
  const groups = new Map<number, { name: string; choices: string[] }>();
  for (const option of options ?? []) {
    const group = groups.get(option.groupId) ?? { name: option.groupName, choices: [] };
    group.choices.push(option.name);
    groups.set(option.groupId, group);
  }
  return [...groups.values()].map((group) => `${group.name}: ${group.choices.join(", ")}`).join(" · ");
}

export function cartLineKey(item: { id: number; options?: CartOption[] }) {
  const ids = (item.options ?? []).map((option) => option.id).sort((a, b) => a - b);
  return ids.length ? `${item.id}:${ids.join(",")}` : String(item.id);
}

function matchesLine(item: CartItem, key: number | string) {
  if (typeof key === "number") return item.id === key;
  return cartLineKey(item) === key;
}

/** The bag that a swap would empty: what is lost, said before asking (QA R3-36). */
export type CartConflict = { storeName: string; itemCount?: number; subtotal?: number };

function bagConflict(items: CartItem[]): CartConflict {
  return {
    storeName: items[0].storeName,
    itemCount: cartItemCount(items),
    subtotal: Math.round(cartSubtotal(items) * 100) / 100,
  };
}

export type CartResult = {
  items: CartItem[];
  error?: string;
  /** Set when the bag holds another store's items: the screen can offer to swap the bag. */
  conflict?: CartConflict;
};

const VERTICAL_LABEL: Record<StoreKind, string> = {
  restaurant: "Restaurante",
  market: "Mercado",
  service: "Serviço",
};

export function normalizeStoreKind(kind?: string | null): StoreKind {
  if (kind === "market" || kind === "service" || kind === "restaurant") return kind;
  return "restaurant";
}

export function storeKindLabel(kind?: string | null): string {
  return VERTICAL_LABEL[normalizeStoreKind(kind)];
}

export function addProductToCart(items: CartItem[], product: CartProduct, quantity = 1): CartResult {
  if (!Number.isInteger(quantity) || quantity < 1) return { items, error: "A quantidade precisa ser maior que zero." };

  const nextKind = normalizeStoreKind(product.storeKind);
  const nextProduct: CartProduct = { ...product, storeKind: nextKind, flashEnabled: Boolean(product.flashEnabled) };

  if (items.length > 0) {
    const currentKind = normalizeStoreKind(items[0].storeKind);
    if (currentKind !== nextKind) {
      return {
        items,
        error: `Sua sacola é de ${storeKindLabel(currentKind)}. Não misture com ${storeKindLabel(nextKind)} no mesmo pedido.`,
        conflict: bagConflict(items),
      };
    }
    if (items[0].storeId !== nextProduct.storeId) {
      return {
        items,
        error: "Seu pedido só pode reunir produtos da mesma loja.",
        conflict: bagConflict(items),
      };
    }
  }

  const lineKey = cartLineKey(nextProduct);
  const existing = items.find((item) => cartLineKey(item) === lineKey);
  if (existing) {
    return {
      items: items.map((item) =>
        cartLineKey(item) === lineKey ? { ...item, quantity: item.quantity + quantity } : item,
      ),
    };
  }
  return { items: [...items, { ...nextProduct, quantity }] };
}

export function updateCartQuantity(items: CartItem[], productId: number | string, quantity: number): CartItem[] {
  if (!Number.isInteger(quantity) || quantity <= 0) return items.filter((item) => !matchesLine(item, productId));
  return items.map((item) => matchesLine(item, productId) ? { ...item, quantity } : item);
}

/**
 * Keeps the note exactly as typed: this runs on every keystroke, so trimming
 * here would eat the space before the next word ("sem sal" → "semsal").
 * Trim only when the order is sent (cartNoteForOrder).
 */
export function updateCartNote(items: CartItem[], productId: number | string, note: string): CartItem[] {
  return items.map((item) => matchesLine(item, productId) ? { ...item, note: note.trim() ? note.slice(0, 500) : undefined } : item);
}

/** The note as it goes out with the order: trimmed, or nothing. */
export function cartNoteForOrder(note: string | undefined): string | undefined {
  return note?.trim() || undefined;
}

export function removeCartItem(items: CartItem[], productId: number | string): CartItem[] {
  return items.filter((item) => !matchesLine(item, productId));
}

export function cartSubtotal(items: CartItem[]): number {
  return items.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
}

export function cartDeliveryFee(items: CartItem[]): number {
  return items.length > 0 ? Number(items[0].deliveryFee) : 0;
}

export function cartTotal(items: CartItem[]): number {
  return cartSubtotal(items) + cartDeliveryFee(items);
}

/** Sold by weight or volume: the quantity is kilos or liters, not pieces. */
export function cartLineByMeasure(item: { saleUnit?: string | null }): boolean {
  const unit = normalizeSaleUnit(item.saleUnit);
  return unit === "kg" || unit === "g" || unit === "L" || unit === "ml";
}

/**
 * Items in the bag. A line sold by kg or liter counts once: 2 kg of banana
 * is one item, not two (QA R3-35).
 */
export function cartItemCount(items: CartItem[]): number {
  return items.reduce((total, item) => total + (cartLineByMeasure(item) ? 1 : item.quantity), 0);
}

/** "2 kg", "3 cx" or "2" for the quantity of a bag line (QA R3-35). */
export function cartQuantityLabel(item: { quantity: number; saleUnit?: string | null }): string {
  const unit = normalizeSaleUnit(item.saleUnit);
  return unit === "unit" ? String(item.quantity) : `${item.quantity} ${SALE_UNIT_LABELS[unit]}`;
}

/** "2 kg · Banana prata" or "2 × X-Burguer" for an order summary line (QA R3-35). */
export function cartLineLabel(item: { quantity: number; name: string; saleUnit?: string | null }): string {
  return normalizeSaleUnit(item.saleUnit) === "unit"
    ? `${item.quantity} × ${item.name}`
    : `${cartQuantityLabel(item)} · ${item.name}`;
}

/** "R$ 6,90 / kg" for a weighed item, "R$ 6,90 cada" otherwise (QA R3-35). */
export function cartUnitPriceLabel(item: {
  price: string | number;
  saleUnit?: string | null;
  packSize?: string | number | null;
}): string {
  if (normalizeSaleUnit(item.saleUnit) === "unit") {
    const amount = Number(item.price);
    return `R$\u00a0${(Number.isFinite(amount) ? amount : 0).toFixed(2).replace(".", ",")} cada`;
  }
  return formatCatalogPrice(item.price, item.saleUnit, item.packSize).replace("R$ ", "R$\u00a0");
}

/** Said under the total when a line is sold by weight (QA R3-35). */
export const CART_WEIGHT_NOTE = "Itens por peso: o peso final pode variar um pouco na separação.";

/**
 * Under the quantity of an item sold by weight or volume: "Vendido por kg, de
 * 1 em 1 kg. ..." so "2" is never read as two pieces (QA R4-24, R3-35).
 */
export function weightStepNote(saleUnit?: string | null): string | null {
  if (!cartLineByMeasure({ saleUnit })) return null;
  const label = SALE_UNIT_LABELS[normalizeSaleUnit(saleUnit)];
  return `Vendido por ${label}, de 1 em 1 ${label}. ${CART_WEIGHT_NOTE}`;
}

export function cartStoreKind(items: CartItem[]): StoreKind | null {
  return items.length ? normalizeStoreKind(items[0].storeKind) : null;
}

export function cartFlashEligible(items: CartItem[]): boolean {
  return items.length > 0 && Boolean(items[0].flashEnabled);
}
