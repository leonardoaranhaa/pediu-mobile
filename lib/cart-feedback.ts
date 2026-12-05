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

export function cartAddedMessage(quantity: number, productName: string) {
  return quantity === 1
    ? `${productName} foi para a sacola.`
    : `${quantity} × ${productName} foram para a sacola.`;
}
