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

export type CartResult = {
  items: CartItem[];
  error?: string;
  /** Set when the bag holds another store's items: the screen can offer to swap the bag. */
  conflict?: { storeName: string };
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
        conflict: { storeName: items[0].storeName },
      };
    }
    if (items[0].storeId !== nextProduct.storeId) {
      return {
        items,
        error: "Seu pedido só pode reunir produtos da mesma loja.",
        conflict: { storeName: items[0].storeName },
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

export function cartItemCount(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function cartStoreKind(items: CartItem[]): StoreKind | null {
  return items.length ? normalizeStoreKind(items[0].storeKind) : null;
}

export function cartFlashEligible(items: CartItem[]): boolean {
  return items.length > 0 && Boolean(items[0].flashEnabled);
}
