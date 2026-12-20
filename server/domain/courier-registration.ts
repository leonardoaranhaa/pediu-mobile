import { courierIdentityProblems, type CourierIdentity } from "../../shared/courier-checks";
import { isValidPlate, plateInput } from "../../lib/courier-documents";

export type CourierRegistrationInput = CourierIdentity & {
  vehiclePlate?: string | null;
  documentPhoto?: string | null;
  vehiclePhoto?: string | null;
  selfiePhoto?: string | null;
  vehicleDocumentPhoto?: string | null;
};

/**
 * Checked again on the server, whatever the form let through: the numbers,
 * the dates, the category and every photo. The first problem is what the
 * courier reads; the form shows the same words before sending.
 */
export function courierRegistrationProblem(
  input: CourierRegistrationInput,
  today: string,
): string | null {
  const problems = courierIdentityProblems(input, today);
  if (input.vehicleType !== "bike") {
    const plate = plateInput(input.vehiclePlate ?? "");
    if (!plate) problems.unshift("Informe a placa do veículo.");
    else if (!isValidPlate(plate)) problems.unshift("A placa precisa estar no formato ABC1D23 ou ABC1234.");
    if (!input.vehicleDocumentPhoto) problems.push("Envie a foto do documento do veículo (CRLV).");
  }
  if (!input.documentPhoto) problems.push("Envie a foto da CNH.");
  if (!input.vehiclePhoto) problems.push("Envie a foto do veículo.");
  if (!input.selfiePhoto) problems.push("Tire a selfie pela câmera do celular.");
  return problems[0] ?? null;
}
