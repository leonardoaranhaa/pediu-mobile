import { cartLineByMeasure, cartQuantityLabel } from "./cart";
/**
 * "Item added" feedback that survives the product screen closing: the product
 * screen announces, and a bar mounted at the app root shows it wherever the
 * customer lands (store, search or home).
 */
type Listener = (message: string) => void;

const listeners = new Set<Listener>();

export function announceCartAdded(message: string) {
  listeners.forEach((listener) => listener(message));
}

export function subscribeCartAdded(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * "2 × X-Burguer foram para a sacola." or, for an item sold by weight or volume,
 * "2 kg de Banana prata foram para a sacola." ("2 ×" read as two bananas, QA R5-04).
 */
export function cartAddedMessage(quantity: number, productName: string, saleUnit?: string | null) {
  if (cartLineByMeasure({ saleUnit })) {
    const amount = cartQuantityLabel({ quantity, saleUnit });
    return `${amount} de ${productName} ${quantity === 1 ? "foi" : "foram"} para a sacola.`;
  }
  return quantity === 1
    ? `${productName} foi para a sacola.`
    : `${quantity} × ${productName} foram para a sacola.`;
}
