/**
 * What "Excluir minha conta" says. A store owner also loses the store: it
 * closes and leaves the app with its menu, and the server refuses while an
 * order is still open (QA R3-09). Kept free of React Native for unit tests.
 */

const OPEN_ORDER_STATUSES = new Set(["Pendente", "Aceito", "Preparando", "Pronto", "A caminho"]);

export function openOrderCount(orders: readonly { status: string }[] | undefined) {
  return (orders ?? []).filter((order) => OPEN_ORDER_STATUSES.has(order.status)).length;
}

export function deleteAccountCopy(input: {
  isMerchant: boolean;
  storeName?: string | null;
  openStoreOrders?: number;
}) {
  const history = "Pedidos antigos continuam no histórico, sem os seus dados.";
  if (!input.isMerchant) {
    return {
      intro: `A conta sai do Pediu na hora. ${history}`,
      confirm: `A conta sai do Pediu e o e-mail pode ser usado numa conta nova. ${history} Para usar outro papel, crie uma conta nova.`,
      blocked: null as string | null,
    };
  }
  const store = input.storeName?.trim() ? `A loja ${input.storeName.trim()}` : "Sua loja";
  const storeLine = `${store} fecha e sai do Pediu: os clientes deixam de ver a loja e o cardápio, e ninguém consegue pedir.`;
  const open = input.openStoreOrders ?? 0;
  return {
    intro: `A conta sai do Pediu na hora. ${storeLine} ${history}`,
    confirm: `${storeLine} ${history} O e-mail pode ser usado numa conta nova.`,
    blocked:
      open > 0
        ? `${open === 1 ? "A loja tem 1 pedido em andamento" : `A loja tem ${open} pedidos em andamento`}. Entregue ou recuse antes de excluir a conta: o cliente precisa saber o que acontece com o pedido.`
        : null,
  };
}
