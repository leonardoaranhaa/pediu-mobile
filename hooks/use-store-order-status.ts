import { onlineManager } from "@tanstack/react-query";
import { showMessage } from "@/lib/confirm";
import { STORE_ORDER_OFFLINE } from "@/lib/order-copy";
import { trpc } from "@/lib/trpc";
import { friendlyUserMessage } from "@/lib/user-message";

/**
 * The store's order actions (accept, start cooking, ready, refuse...). Offline
 * they say so at once and nothing is queued: a paused mutation would run by
 * itself when the connection came back, maybe long after the cook moved on
 * (QA R3-10, same as the customer's cancel in R2-84).
 */
export function useStoreOrderStatus({
  onChanged,
  onError,
}: {
  onChanged?: () => void;
  onError?: (message: string) => void;
} = {}) {
  const mutation = trpc.pediu.orders.status.useMutation({
    networkMode: "always",
    onSuccess: () => onChanged?.(),
    onError: (error) => {
      const message = friendlyUserMessage(error.message);
      if (onError) onError(message);
      else showMessage({ title: "O pedido não mudou", message });
    },
  });
  const mutate: typeof mutation.mutate = (input, options) => {
    if (!onlineManager.isOnline()) {
      showMessage({ title: "Sem conexão", message: STORE_ORDER_OFFLINE });
      return;
    }
    mutation.mutate(input, options);
  };
  return { ...mutation, mutate };
}
