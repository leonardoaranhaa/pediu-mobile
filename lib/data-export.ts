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
  courierProfile?: ExportedCourier | null;
};

type ExportedCourier = {
  vehicleType?: string | null;
  vehiclePlate?: string | null;
  documentNumber?: string | null;
  pixKey?: string | null;
  workArea?: string | null;
  workHours?: string | null;
  documentPhoto?: string | null;
  vehiclePhoto?: string | null;
  selfiePhoto?: string | null;
};

const VEHICLE_LABELS: Record<string, string> = { bike: "Bicicleta", moto: "Moto", car: "Carro" };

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

function filled(value: string | null | undefined, empty = "Não informado") {
  return value?.trim() || empty;
}

/** A courier's sign-up, line by line; the photos themselves (or their links) go in the file (R3-01). */
function courierLines(courier: ExportedCourier): ExportLine[] {
  const photos = [
    courier.documentPhoto ? "CNH" : null,
    courier.vehiclePhoto ? "veículo" : null,
    courier.selfiePhoto ? "selfie" : null,
  ].filter(Boolean);
  return [
    { label: "Veículo", value: (courier.vehicleType && VEHICLE_LABELS[courier.vehicleType]) || "Não informado" },
    { label: "Placa", value: filled(courier.vehiclePlate, "Não informada") },
    { label: "CNH", value: filled(courier.documentNumber, "Não informada") },
    { label: "Chave PIX", value: filled(courier.pixKey, "Não informada") },
    { label: "Área de entrega", value: filled(courier.workArea, "Não informada") },
    { label: "Horários", value: filled(courier.workHours) },
    {
      label: "Fotos dos documentos",
      value: photos.length ? `${photos.length} no arquivo (${photos.join(", ")})` : "Nenhuma",
    },
  ];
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
    ...(data.courierProfile ? courierLines(data.courierProfile) : []),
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
