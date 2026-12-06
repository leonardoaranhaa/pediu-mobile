import { isValidPlate, plateInput } from "../../lib/courier-documents";

type Vehicle = "bike" | "moto" | "car";
type Status = "pending" | "approved" | "rejected" | "suspended";
type Availability = "offline" | "available" | "busy";

/** What a courier may change in their own profile after signing up. */
export type CourierProfileEdit = {
  vehicleType?: Vehicle;
  vehiclePlate?: string | null;
  /** New vehicle photo, required when the vehicle or the plate changes. */
  vehiclePhoto?: string;
  phone?: string;
  pixKey?: string;
  workArea?: string;
  workHours?: string;
};

export type CourierProfileNow = {
  status: Status;
  availability: Availability;
  vehicleType: Vehicle;
  vehiclePlate: string | null;
};

export type CourierProfileValues = {
  vehicleType?: Vehicle;
  vehiclePlate?: string | null;
  vehiclePhoto?: string;
  phone?: string;
  pixKey?: string;
  workArea?: string;
  workHours?: string;
  status?: Status;
  approvedAt?: null;
  statusReason?: string | null;
  availability?: Availability;
};

/** Shown on the "em análise" screen after a vehicle change sends the profile back to review. */
export const VEHICLE_REVIEW_REASON =
  "Você trocou o veículo ou a placa. A equipe confere a nova foto e libera as corridas de novo.";

export type CourierProfileEditPlan =
  | { ok: false; message: string }
  | { ok: true; values: CourierProfileValues; reReview: boolean };

function samePlate(a: string | null | undefined, b: string | null | undefined) {
  return plateInput(a ?? "") === plateInput(b ?? "");
}

/**
 * What an edit of the courier profile writes. PIX key, area, hours and phone
 * change on the spot. The vehicle and the plate were checked by the admin, so
 * changing them needs a new vehicle photo and, for an approved courier, a new
 * review: the profile goes back to "pending" and offline until approved.
 * A rejected or suspended profile keeps its status (an edit never lifts it),
 * and a courier on a ride cannot swap vehicles mid-delivery.
 */
export function planCourierProfileEdit(
  current: CourierProfileNow,
  edit: CourierProfileEdit,
): CourierProfileEditPlan {
  const vehicleType = edit.vehicleType ?? current.vehicleType;
  const plateTyped = edit.vehiclePlate !== undefined;
  const vehiclePlate =
    vehicleType === "bike"
      ? null
      : plateTyped
        ? plateInput(edit.vehiclePlate ?? "") || null
        : current.vehiclePlate;
  if (vehicleType !== "bike" && !vehiclePlate)
    return { ok: false, message: "Informe a placa do veículo." };
  const vehicleChanged =
    vehicleType !== current.vehicleType || !samePlate(vehiclePlate, current.vehiclePlate);
  if (vehicleChanged && vehiclePlate && !isValidPlate(vehiclePlate))
    return { ok: false, message: "A placa precisa estar no formato ABC1D23 ou ABC1234." };
  const reReview = vehicleChanged || Boolean(edit.vehiclePhoto);
  if (vehicleChanged && !edit.vehiclePhoto)
    return { ok: false, message: "Envie uma foto do novo veículo para a análise." };
  if (reReview && current.availability === "busy")
    return { ok: false, message: "Termine a corrida em andamento antes de trocar o veículo." };

  const values: CourierProfileValues = {};
  if (edit.phone !== undefined) values.phone = edit.phone;
  if (edit.pixKey !== undefined) values.pixKey = edit.pixKey;
  if (edit.workArea !== undefined) values.workArea = edit.workArea;
  if (edit.workHours !== undefined) values.workHours = edit.workHours;
  if (reReview) {
    values.vehicleType = vehicleType;
    values.vehiclePlate = vehiclePlate;
    values.vehiclePhoto = edit.vehiclePhoto;
    if (current.status === "approved" || current.status === "pending") {
      values.status = "pending";
      values.approvedAt = null;
      values.statusReason = VEHICLE_REVIEW_REASON;
      values.availability = "offline";
    }
  }
  return { ok: true, values, reReview };
}
