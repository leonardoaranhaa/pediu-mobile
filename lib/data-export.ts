/** The data export (LGPD access request), as a person reads it and as a file. */
import { maskPhoneTyping } from "./br-fields";
import { formatBrDate } from "../shared/courier-checks";

function displayPhone(phone?: string | null) {
  const value = phone?.trim();
  return value ? maskPhoneTyping(value) : "Não informado";
}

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
  notificationPreferences?: {
    orderUpdates?: number;
    supportMessages?: number;
    promotions?: number;
    pushEnabled?: number;
  } | null;
  loyalty?: { account: { points?: number } | null; history: unknown[] };
  couponsUsed?: unknown[];
  reviews?: unknown[];
  orderChatMessages?: unknown[];
  supportTicketMessages?: unknown[];
};

type ExportedCourier = {
  phone?: string | null;
  vehicleType?: string | null;
  vehiclePlate?: string | null;
  documentNumber?: string | null;
  pixKey?: string | null;
  workArea?: string | null;
  workHours?: string | null;
  documentPhoto?: string | null;
  vehiclePhoto?: string | null;
  selfiePhoto?: string | null;
  vehicleDocumentPhoto?: string | null;
  cpf?: string | null;
  birthDate?: string | null;
  cnhCategory?: string | null;
  cnhExpiresAt?: string | null;
  cnhFirstLicenseAt?: string | null;
  renavam?: string | null;
  vehicleLicenseYear?: number | null;
  vehicleOwnerName?: string | null;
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
    courier.vehicleDocumentPhoto ? "documento do veículo" : null,
  ].filter(Boolean);
  return [
    { label: "Veículo", value: (courier.vehicleType && VEHICLE_LABELS[courier.vehicleType]) || "Não informado" },
    { label: "Placa", value: filled(courier.vehiclePlate, "Não informada") },
    { label: "CNH", value: filled(courier.documentNumber, "Não informada") },
    { label: "CPF", value: filled(courier.cpf) },
    { label: "Nascimento", value: filled(courier.birthDate ? formatBrDate(courier.birthDate) : null, "Não informado") },
    { label: "Categoria da CNH", value: filled(courier.cnhCategory, "Não informada") },
    { label: "Validade da CNH", value: filled(courier.cnhExpiresAt ? formatBrDate(courier.cnhExpiresAt) : null, "Não informada") },
    { label: "1ª habilitação", value: filled(courier.cnhFirstLicenseAt ? formatBrDate(courier.cnhFirstLicenseAt) : null, "Não informada") },
    { label: "RENAVAM", value: filled(courier.renavam) },
    { label: "Licenciamento", value: courier.vehicleLicenseYear ? String(courier.vehicleLicenseYear) : "Não informado" },
    { label: "Dono do veículo", value: filled(courier.vehicleOwnerName, "O próprio entregador") },
    { label: "Chave PIX", value: filled(courier.pixKey, "Não informada") },
    { label: "Área de entrega", value: filled(courier.workArea, "Não informada") },
    { label: "Horários", value: filled(courier.workHours) },
    {
      label: "Fotos dos documentos",
      value: photos.length ? `${photos.length} no arquivo (${photos.join(", ")})` : "Nenhuma",
    },
  ];
}

function notificationLine(prefs: NonNullable<Exported["notificationPreferences"]> | null | undefined) {
  if (!prefs) return "Padrão do app";
  const on = [
    prefs.orderUpdates ? "pedidos" : null,
    prefs.supportMessages ? "suporte" : null,
    prefs.promotions ? "ofertas" : null,
  ].filter(Boolean);
  const kinds = on.length ? `Avisos de ${on.join(", ")}` : "Nenhum aviso ligado";
  return `${kinds} · push ${prefs.pushEnabled ? "ligado" : "desligado"}`;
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
    // A courier gives the phone in the courier sign-up, not in the account (QA R4-14).
    // "(11) 98765-4321" as typed in the sign-up, not the stored digits (QA R5-06).
    { label: "Telefone", value: displayPhone(data.profile.phone || data.courierProfile?.phone) },
    { label: "Conta criada em", value: when(data.profile.createdAt) },
    { label: "Endereços", value: count(data.addresses, "endereço", "endereços") },
    { label: "Pedidos", value: count(data.orders, "pedido", "pedidos") },
    { label: "Avisos", value: count(data.notifications, "aviso", "avisos") },
    { label: "Consentimentos", value: count(data.consents, "registro", "registros") },
    { label: "Chamados de suporte", value: count(data.supportTickets, "chamado", "chamados") },
    { label: "Formas de pagamento ligadas", value: methods.length ? methods.join(", ") : "Padrão do app" },
    { label: "Notificações", value: notificationLine(data.notificationPreferences) },
    {
      label: "Clube Pediu",
      value: `${data.loyalty?.account?.points ?? 0} pontos · ${count(data.loyalty?.history ?? [], "movimento", "movimentos").toLowerCase()}`,
    },
    { label: "Cupons usados", value: count(data.couponsUsed ?? [], "cupom", "cupons") },
    { label: "Avaliações", value: count(data.reviews ?? [], "avaliação", "avaliações") },
    { label: "Mensagens dos pedidos", value: count(data.orderChatMessages ?? [], "mensagem", "mensagens") },
    { label: "Mensagens dos chamados", value: count(data.supportTicketMessages ?? [], "mensagem", "mensagens") },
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
