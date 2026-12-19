/**
 * The status pill on top of the merchant panel. A store still under review
 * (or rejected) is not shown to customers, so it never reads "Aberta" and the
 * pill does not toggle the open switch.
 */
export function sellerStoreStatus(store: {
  approvalStatus?: "pending" | "approved" | "rejected" | null;
  paused?: boolean | null;
  isOpen: number | boolean | null;
}): { label: string; tone: "success" | "accent" | "neutral"; canToggle: boolean } {
  if (store.approvalStatus === "pending")
    return { label: "Em análise", tone: "accent", canToggle: false };
  if (store.approvalStatus === "rejected")
    return { label: "Não aprovada", tone: "neutral", canToggle: false };
  if (store.paused) return { label: "Pausada", tone: "neutral", canToggle: true };
  return store.isOpen
    ? { label: "Aberta", tone: "success", canToggle: true }
    : { label: "Fechada", tone: "neutral", canToggle: true };
}
