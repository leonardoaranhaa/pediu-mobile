/**
 * Checks on a courier's documents, shared by the sign-up form, the server
 * and the admin screen, so all three say the same thing.
 *
 * Two kinds of result:
 * - problems: the sign-up cannot be sent (a wrong number, an expired CNH,
 *   a category that does not fit the vehicle, under 18, an old licensing).
 * - alerts: the team looks closer before approving (under 21 on a motorbike,
 *   no EAR, a vehicle in someone else's name, a licensing from last year,
 *   the same document in another account, what the plate lookup found).
 */

import { isValidCpf } from "./br-documents";

export type CourierVehicleType = "bike" | "moto" | "car";

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

/**
 * CNH registration number (11 digits, two check digits). When the first
 * remainder is 10 the published rules disagree on the second digit, so only
 * the first is checked then: a real CNH is never refused by our math.
 */
export function isValidCnhNumber(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;
  const base = digits.slice(0, 9).split("").map(Number);
  const first = base.reduce((sum, digit, index) => sum + digit * (9 - index), 0) % 11;
  if (first >= 10) return digits[9] === "0";
  if (Number(digits[9]) !== first) return false;
  const rest = base.reduce((sum, digit, index) => sum + digit * (index + 1), 0) % 11;
  const second = rest >= 10 ? 0 : rest;
  return Number(digits[10]) === second;
}

/** RENAVAM: 11 digits (older 9-digit ones get two zeros in front), weights 3298765432, mod 11. */
export function isValidRenavam(value: string): boolean {
  const raw = onlyDigits(value);
  if (raw.length !== 9 && raw.length !== 11) return false;
  const digits = raw.padStart(11, "0");
  if (/^(\d)\1+$/.test(digits)) return false;
  const weights = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
  const check = 11 - (sum % 11);
  return (check > 9 ? 0 : check) === Number(digits[10]);
}

/** What the RENAVAM field keeps while typing: digits only, at most 11. */
export function renavamInput(value: string): string {
  return onlyDigits(value).slice(0, 11);
}

/** What the CPF field keeps while typing: digits only, at most 11. */
export function cpfInput(value: string): string {
  return onlyDigits(value).slice(0, 11);
}

/** "123.456.789-09" for the admin screen. */
export function formatCpf(value: string | null | undefined): string {
  const digits = onlyDigits(value ?? "");
  if (digits.length !== 11) return value ?? "";
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/** Categories printed on a CNH. */
export const CNH_CATEGORIES = ["A", "B", "AB", "AC", "AD", "AE", "C", "D", "E"] as const;
export type CnhCategory = (typeof CNH_CATEGORIES)[number];

export function isCnhCategory(value: string | null | undefined): value is CnhCategory {
  return (CNH_CATEGORIES as readonly string[]).includes(value ?? "");
}

/** A motorbike needs an A; a car needs B or higher (C, D and E include B). */
export function categoryFitsVehicle(category: CnhCategory, vehicle: CourierVehicleType): boolean {
  if (vehicle === "moto") return category.startsWith("A");
  if (vehicle === "car") return category !== "A";
  return true;
}

/** "31/12/2027" → "2027-12-31"; null when it is not a real date. */
export function parseBrDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  return iso;
}

/** "2027-12-31" → "31/12/2027". */
export function formatBrDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [year, month, day] = iso.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : iso;
}

/** While typing a date: digits only, with the slashes put in ("3112" → "31/12"). */
export function brDateInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Today in São Paulo as yyyy-mm-dd: the courier's "today", not the server's UTC day. */
export function todayInBrazil(now: Date = new Date()): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Whole years between two yyyy-mm-dd days. */
export function yearsBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  let years = ty - fy;
  if (tm < fm || (tm === fm && td < fd)) years -= 1;
  return years;
}

/** Days from `fromIso` to `toIso` (negative when `toIso` is earlier). */
export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T12:00:00Z`);
  const to = Date.parse(`${toIso}T12:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/** The motofrete law (Lei 12.009/2009, art. 2º): 2 years with the category, 21 years old. */
export const MOTOFRETE_MIN_LICENSE_YEARS = 2;
export const MOTOFRETE_MIN_AGE = 21;
export const COURIER_MIN_AGE = 18;

/** What the courier sends about the CNH and the vehicle (the new fields). */
export type CourierIdentity = {
  vehicleType: CourierVehicleType;
  cpf?: string | null;
  /** yyyy-mm-dd */
  birthDate?: string | null;
  documentNumber?: string | null;
  cnhCategory?: string | null;
  /** yyyy-mm-dd */
  cnhExpiresAt?: string | null;
  /** yyyy-mm-dd, "1ª habilitação" on the CNH */
  cnhFirstLicenseAt?: string | null;
  cnhEar?: boolean | null;
  /** The courier says the A category is 2 years old or more (the CNH shows only the first license). */
  motoCategoryTwoYears?: boolean | null;
  renavam?: string | null;
  vehicleLicenseYear?: number | null;
  /** Null or empty when the vehicle is the courier's own. */
  vehicleOwnerName?: string | null;
};

/** Why the sign-up cannot be sent, in the order of the form. Empty when it can. */
export function courierIdentityProblems(input: CourierIdentity, today: string): string[] {
  const problems: string[] = [];
  const motorized = input.vehicleType !== "bike";

  if (!input.cpf || !isValidCpf(input.cpf)) problems.push("O CPF não é válido. Confira os números.");

  if (!input.birthDate) problems.push("Informe a data de nascimento.");
  else if (yearsBetween(input.birthDate, today) < COURIER_MIN_AGE)
    problems.push("Para entregar pelo Pediu é preciso ter 18 anos ou mais.");

  if (!input.documentNumber || !isValidCnhNumber(input.documentNumber))
    problems.push("O número da CNH não confere. Use o número de registro, com 11 números.");

  if (!isCnhCategory(input.cnhCategory)) problems.push("Escolha a categoria da CNH.");
  else if (!categoryFitsVehicle(input.cnhCategory, input.vehicleType))
    problems.push(
      input.vehicleType === "moto"
        ? "Para entregar de moto a CNH precisa ter a categoria A."
        : "Para entregar de carro a CNH precisa ter a categoria B.",
    );

  if (!input.cnhExpiresAt) problems.push("Informe a validade da CNH.");
  else if (input.cnhExpiresAt < today) problems.push("A CNH está vencida. Renove antes de se cadastrar.");

  if (!input.cnhFirstLicenseAt) problems.push("Informe a data da 1ª habilitação.");
  else if (input.cnhFirstLicenseAt > today) problems.push("A data da 1ª habilitação está no futuro.");
  else if (
    input.vehicleType === "moto" &&
    yearsBetween(input.cnhFirstLicenseAt, today) < MOTOFRETE_MIN_LICENSE_YEARS
  )
    problems.push("A lei do motofrete pede pelo menos 2 anos de habilitação na categoria A.");

  if (input.vehicleType === "moto" && !input.motoCategoryTwoYears)
    problems.push("Confirme que tem a categoria A há 2 anos ou mais.");

  if (motorized) {
    if (!input.renavam || !isValidRenavam(input.renavam))
      problems.push("O RENAVAM não confere. Ele tem 11 números e está no documento do veículo.");
    const year = Number(today.slice(0, 4));
    if (!input.vehicleLicenseYear) problems.push("Informe o ano do licenciamento do veículo.");
    else if (input.vehicleLicenseYear > year) problems.push("O ano do licenciamento está no futuro.");
    else if (input.vehicleLicenseYear < year - 1)
      problems.push("O licenciamento do veículo está atrasado. Regularize no Detran antes de se cadastrar.");
    if (input.vehicleOwnerName != null && input.vehicleOwnerName.trim().length > 0 && input.vehicleOwnerName.trim().length < 3)
      problems.push("Escreva o nome completo do dono do veículo.");
  }
  return problems;
}

/** A point for the team to look at, with how serious it is. */
export type CourierAlert = { level: "danger" | "warning"; text: string };

/** Alerts that come only from what the courier typed (duplicates and the plate lookup come from the server). */
export function courierIdentityAlerts(input: CourierIdentity, today: string): CourierAlert[] {
  const alerts: CourierAlert[] = [];
  if (
    input.vehicleType === "moto" &&
    input.birthDate &&
    yearsBetween(input.birthDate, today) < MOTOFRETE_MIN_AGE
  )
    alerts.push({
      level: "warning",
      text: "Tem menos de 21 anos. A lei do motofrete pede 21 anos para entregar de moto.",
    });
  if (input.vehicleType !== "bike" && input.cnhEar === false)
    alerts.push({
      level: "warning",
      text: "A CNH não tem EAR (exerce atividade remunerada).",
    });
  if (input.cnhExpiresAt && input.cnhExpiresAt >= today && daysBetween(today, input.cnhExpiresAt) <= 30)
    alerts.push({ level: "warning", text: `A CNH vence em ${formatBrDate(input.cnhExpiresAt)}.` });
  if (input.vehicleType !== "bike" && input.vehicleOwnerName?.trim())
    alerts.push({
      level: "warning",
      text: `O veículo está no nome de outra pessoa: ${input.vehicleOwnerName.trim()}.`,
    });
  if (input.vehicleType !== "bike" && input.vehicleLicenseYear === Number(today.slice(0, 4)) - 1)
    alerts.push({
      level: "warning",
      text: `Licenciamento de ${input.vehicleLicenseYear}. Confira no calendário do Detran se o deste ano já venceu.`,
    });
  return alerts;
}

/** The courier must send the new data again before this day (couriers approved before the new checks). */
export const LEGACY_COURIER_DOCUMENTS_DEADLINE = "2027-01-31";

/** A profile approved before the new checks has no CPF on file. */
export function needsDocumentUpdate(profile: { cpf?: string | null; status: string }): boolean {
  return profile.status === "approved" && !profile.cpf;
}

/**
 * Why an approved courier cannot go online now, or null. A CNH that expired
 * takes the courier off the road until a new one is sent; a profile from
 * before the new checks may keep delivering until the deadline.
 */
export function courierOnlineBlock(
  profile: { cpf?: string | null; status: string; cnhExpiresAt?: string | null },
  today: string,
): string | null {
  if (profile.cnhExpiresAt && profile.cnhExpiresAt < today)
    return "Sua CNH venceu. Envie a CNH renovada em Conta > Atualizar documentos para voltar a receber corridas.";
  if (needsDocumentUpdate(profile) && today > LEGACY_COURIER_DOCUMENTS_DEADLINE)
    return `O prazo para atualizar seus documentos terminou em ${formatBrDate(LEGACY_COURIER_DOCUMENTS_DEADLINE)}. Envie os dados novos em Conta > Atualizar documentos.`;
  return null;
}

/** What the team ticks before approving. Every item is required. */
export const COURIER_REVIEW_CHECKLIST = [
  { id: "cnh_photo", label: "A foto é de uma CNH legível, com o mesmo nome, CPF e número digitados." },
  { id: "cnh_data", label: "Categoria, validade e 1ª habilitação batem com a CNH." },
  { id: "face", label: "O rosto da selfie é o mesmo da foto da CNH." },
  { id: "vehicle_document", label: "O documento do veículo mostra a mesma placa, o RENAVAM e o licenciamento digitados." },
  { id: "vehicle_photo", label: "A placa aparece na foto do veículo, e modelo e cor batem com a consulta de placa." },
  { id: "qr_code", label: "Li o QR Code da CNH e do documento do veículo no app Vio, e os dados conferem." },
] as const;
export type CourierReviewCheckId = (typeof COURIER_REVIEW_CHECKLIST)[number]["id"];

/** Items that do not apply to a bicycle (no plate, no vehicle document). */
const BIKE_SKIPS: CourierReviewCheckId[] = ["vehicle_document"];

export function courierChecklistFor(vehicle: CourierVehicleType) {
  return COURIER_REVIEW_CHECKLIST.filter(
    (item) => vehicle !== "bike" || !BIKE_SKIPS.includes(item.id),
  );
}

/** The checklist items still unticked for this vehicle. */
export function missingChecklistItems(
  vehicle: CourierVehicleType,
  checked: readonly string[],
): CourierReviewCheckId[] {
  return courierChecklistFor(vehicle)
    .map((item) => item.id)
    .filter((id) => !checked.includes(id));
}

/** The stored plate lookup, as the admin screen reads it (see server/plate-lookup.ts). */
export type StoredPlateLookup = {
  status: "not_configured" | "found" | "not_found" | "failed";
  plate?: string;
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  modelYear?: number | null;
  type?: string | null;
  theft?: boolean | null;
  lien?: boolean | null;
  administrative?: boolean | null;
  judicial?: boolean | null;
  detail?: string;
};

export function readPlateLookup(json: string | null | undefined): StoredPlateLookup | null {
  if (!json) return null;
  try {
    const value = JSON.parse(json) as StoredPlateLookup;
    return value && typeof value.status === "string" ? value : null;
  } catch {
    return null;
  }
}

/** One line on what the lookup found, for the admin screen. */
export function plateLookupSummary(lookup: StoredPlateLookup | null): string {
  if (!lookup) return "Consulta de placa ainda não feita.";
  if (lookup.status === "not_configured")
    return "Consulta de placa desligada: falta a chave do serviço no servidor.";
  if (lookup.status === "failed") return `A consulta de placa falhou: ${lookup.detail ?? "sem resposta"}.`;
  if (lookup.status === "not_found") return `A placa ${lookup.plate ?? ""} não tem cadastro na consulta.`.replace("  ", " ");
  const parts = [lookup.brand, lookup.model, lookup.color, lookup.modelYear ? String(lookup.modelYear) : null].filter(Boolean);
  return `Consulta de placa: ${parts.join(" · ") || "sem detalhes"}.`;
}

/** Alerts from the plate lookup: theft, restrictions, plate unknown. */
export function plateLookupAlerts(lookup: StoredPlateLookup | null): CourierAlert[] {
  if (!lookup) return [];
  const alerts: CourierAlert[] = [];
  if (lookup.status === "not_found")
    alerts.push({ level: "danger", text: "A placa não tem cadastro na consulta. Confira se foi digitada certa." });
  if (lookup.status === "found") {
    if (lookup.theft) alerts.push({ level: "danger", text: "A consulta mostra registro de roubo ou furto para esta placa." });
    if (lookup.judicial) alerts.push({ level: "warning", text: "A placa tem restrição judicial (Renajud)." });
    if (lookup.administrative) alerts.push({ level: "warning", text: "A placa tem restrição administrativa." });
  }
  return alerts;
}
