/**
 * Plain rules for the account profile in the Pediu Panel (Painel > Usuários >
 * perfil). Shared by the server and the screen so both say the same thing.
 */

/** "12345678901" becomes "•••••••8901": the team sees enough to tell two people apart. */
export function maskDocument(value: string | null | undefined, visible = 4): string | null {
  const digits = (value ?? "").replace(/\W/g, "");
  if (!digits) return null;
  if (digits.length <= visible) return "•".repeat(digits.length);
  return `${"•".repeat(digits.length - visible)}${digits.slice(-visible)}`;
}

/** Account name as the team reads it: the name, else the e-mail, else "Conta #12". */
export function accountDisplayName(input: { id: number; name?: string | null; email?: string | null }) {
  return input.name?.trim() || input.email?.trim() || `Conta #${input.id}`;
}

export const ACCOUNT_ROLE_LABELS: Record<string, string> = {
  customer: "Cliente",
  user: "Cliente",
  merchant: "Lojista",
  courier: "Motoboy",
  admin: "Equipe Pediu",
};

export const REVIEW_TARGET_LABELS: Record<string, string> = {
  store: "Loja",
  product: "Produto",
  courier: "Entregador",
};

/**
 * Who a fresh change of name or phone touches, written for the audit trail:
 * only the fields that really changed, "de X para Y".
 */
export function contactChanges(
  before: { name?: string | null; phone?: string | null },
  after: { name?: string | null; phone?: string | null },
): Record<string, { from: string; to: string }> {
  const changes: Record<string, { from: string; to: string }> = {};
  for (const key of ["name", "phone"] as const) {
    if (!(key in after) || after[key] === undefined) continue;
    const from = before[key]?.trim() ?? "";
    const to = after[key]?.trim() ?? "";
    if (from !== to) changes[key] = { from, to };
  }
  return changes;
}

/** "4.666" becomes "4,7"; no reviews reads "sem avaliações". */
export function formatRating(average: number | null, count: number): string {
  if (!count || average == null) return "sem avaliações";
  return `${average.toFixed(1).replace(".", ",")} de 5 (${count} ${count === 1 ? "avaliação" : "avaliações"})`;
}
