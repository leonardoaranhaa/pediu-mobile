export type CourierDocumentsDraft = {
  vehicleType: "bike" | "moto" | "car";
  phone: string;
  vehiclePlate: string;
  documentNumber: string;
  documentPhoto?: string;
  vehiclePhoto?: string;
  selfiePhoto?: string;
  vehicleDocumentPhoto?: string;
  pixKey: string;
  workArea: string;
  workHours: string;
};

/** The CNH registration number has 11 digits. */
export const CNH_DIGITS = 11;

/** What the CNH field keeps while typing: digits only, at most 11. */
export function cnhInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, CNH_DIGITS);
}

/** What the plate field keeps while typing: capital letters and digits, at most 7 ("abc-1d23" → "ABC1D23"). */
export function plateInput(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 7);
}

/**
 * What to say under the CNH field about what was typed: letters and symbols
 * are left out, and so is anything past the 11th digit, which used to vanish
 * without a word (R3-05). Empty when the typing is fine.
 */
export function cnhInputNotice(value: string): string {
  if (/[^\d\s.-]/.test(value)) return "A CNH tem só números. Letras e símbolos ficam de fora.";
  if (value.replace(/\D/g, "").length > CNH_DIGITS)
    return `A CNH tem ${CNH_DIGITS} números. Ficaram os ${CNH_DIGITS} primeiros; confira se o número está certo.`;
  return "";
}

/** Old (ABC1234) and Mercosul (ABC1D23) Brazilian plates. */
export function isValidPlate(value: string): boolean {
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(plateInput(value));
}

function cnhGap(documentNumber: string): string | false {
  const digits = documentNumber.replace(/\D/g, "");
  if (!digits) return "a CNH";
  return digits.length !== CNH_DIGITS && `a CNH com ${CNH_DIGITS} números`;
}

function plateGap(vehicleType: CourierDocumentsDraft["vehicleType"], plate: string): string | false {
  if (vehicleType === "bike") return false;
  if (!plate.trim()) return "a placa";
  return !isValidPlate(plate) && "a placa no formato ABC1D23";
}

/** What is still missing before a courier can send the profile, in the order of the form. */
export function missingCourierDocuments(draft: CourierDocumentsDraft): string[] {
  return [
    !draft.phone.trim() && "o telefone",
    cnhGap(draft.documentNumber),
    plateGap(draft.vehicleType, draft.vehiclePlate),
    !draft.pixKey.trim() && "a chave PIX",
    !draft.workArea.trim() && "a área",
    !draft.workHours.trim() && "o horário",
    !(
      draft.documentPhoto &&
      draft.vehiclePhoto &&
      draft.selfiePhoto &&
      (draft.vehicleType === "bike" || draft.vehicleDocumentPhoto)
    ) && "as fotos",
  ].filter((item): item is string => Boolean(item));
}

/** "Falta a placa." / "Faltam as fotos." / "Faltam a CNH, as fotos e o horário." — empty when nothing is missing. */
export function missingDocumentsHint(missing: string[]): string {
  if (!missing.length) return "";
  const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}`;
  // The verb agrees with a plural item too: "Faltam as fotos", not "Falta as fotos".
  const plural = missing.length > 1 || /^(as|os) /.test(missing[0]);
  return `${plural ? "Faltam" : "Falta"} ${list}.`;
}
