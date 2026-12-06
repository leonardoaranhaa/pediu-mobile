/** The data export (LGPD access request), as a person reads it and as a file. */

type Exported = {
  exportedAt: string;
  profile: { name?: string | null; email?: string | null; phone?: string | null; createdAt?: Date | string | null };
  addresses: unknown[];
  orders: unknown[];
  notifications: unknown[];
  consents: { kind?: string; version?: string }[];
  supportTickets: unknown[];
  paymentPreferences: { pixEnabled?: number; cardEnabled?: number; cashEnabled?: number } | null;
};

export type ExportLine = { label: string; value: string };

function count(items: unknown[], one: string, many: string) {
  if (!items.length) return "Nenhum";
  return `${items.length} ${items.length === 1 ? one : many}`;
}

function when(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}

/** One line per kind of data the file carries, in plain words. */
export function dataExportSummary(data: Exported): ExportLine[] {
  const pay = data.paymentPreferences;
  const methods = pay
    ? [pay.pixEnabled ? "PIX" : null, pay.cardEnabled ? "Cartão" : null, pay.cashEnabled ? "Dinheiro" : null].filter(Boolean)
    : [];
  return [
    { label: "Nome", value: data.profile.name?.trim() || "—" },
    { label: "E-mail", value: data.profile.email || "—" },
    { label: "Telefone", value: data.profile.phone || "Não informado" },
    { label: "Conta criada em", value: when(data.profile.createdAt) },
    { label: "Endereços", value: count(data.addresses, "endereço", "endereços") },
    { label: "Pedidos", value: count(data.orders, "pedido", "pedidos") },
    { label: "Avisos", value: count(data.notifications, "aviso", "avisos") },
    { label: "Consentimentos", value: count(data.consents, "registro", "registros") },
    { label: "Chamados de suporte", value: count(data.supportTickets, "chamado", "chamados") },
    { label: "Formas de pagamento ligadas", value: methods.length ? methods.join(", ") : "Padrão do app" },
  ];
}

/** "pediu-meus-dados-2026-12-06.json" */
export function dataExportFileName(exportedAt: string) {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(exportedAt)?.[0] ?? "export";
  return `pediu-meus-dados-${day}.json`;
}

/** The whole export as readable JSON, the file people save or send. */
export function dataExportFileText(data: unknown) {
  return JSON.stringify(data, null, 2);
}
