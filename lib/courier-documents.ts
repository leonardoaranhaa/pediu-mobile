export type CourierDocumentsDraft = {
  vehicleType: "bike" | "moto" | "car";
  phone: string;
  vehiclePlate: string;
  documentNumber: string;
  documentPhoto?: string;
  vehiclePhoto?: string;
  selfiePhoto?: string;
  pixKey: string;
  workArea: string;
  workHours: string;
};

/** What is still missing before a courier can send the profile, in the order of the form. */
export function missingCourierDocuments(draft: CourierDocumentsDraft): string[] {
  return [
    !draft.phone.trim() && "o telefone",
    !draft.documentNumber.trim() && "a CNH",
    draft.vehicleType !== "bike" && !draft.vehiclePlate.trim() && "a placa",
    !draft.pixKey.trim() && "a chave PIX",
    !draft.workArea.trim() && "a área",
    !draft.workHours.trim() && "o horário",
    !(draft.documentPhoto && draft.vehiclePhoto && draft.selfiePhoto) && "as fotos",
  ].filter((item): item is string => Boolean(item));
}

/** "Falta a placa." / "Faltam a CNH, as fotos e o horário." — empty when nothing is missing. */
export function missingDocumentsHint(missing: string[]): string {
  if (!missing.length) return "";
  const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}`;
  return `${missing.length === 1 ? "Falta" : "Faltam"} ${list}.`;
}
