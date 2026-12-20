/**
 * A courier sign-up that passes the document checks (shared/courier-checks.ts),
 * for the go-live scripts and the usage simulation. Every number is made up
 * but has valid check digits; the photos are a tiny placeholder image.
 */
import { completeCpf } from "../shared/br-documents";
import { COURIER_REVIEW_CHECKLIST, todayInBrazil } from "../shared/courier-checks";

const PIXEL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";

/** Appends the CNH check digits to 9 digits; null when the first remainder is 10 (avoided in test data). */
function completeCnh(base: string): string | null {
  const digits = base.replace(/\D/g, "").slice(0, 9).padStart(9, "0").split("").map(Number);
  const first = digits.reduce((sum, digit, index) => sum + digit * (9 - index), 0) % 11;
  if (first >= 10) return null;
  const rest = digits.reduce((sum, digit, index) => sum + digit * (index + 1), 0) % 11;
  return `${digits.join("")}${first}${rest >= 10 ? 0 : rest}`;
}

/** Appends the RENAVAM check digit to 10 digits. */
function completeRenavam(base: string) {
  const digits = base.replace(/\D/g, "").slice(0, 10).padStart(10, "0");
  const weights = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
  const check = 11 - (sum % 11);
  return `${digits}${check > 9 ? 0 : check}`;
}

/** A valid sign-up for courier number `seed` (keeps CPF, CNH and RENAVAM distinct per seed). */
export function courierSignupFixture(
  seed: number,
  vehicleType: "bike" | "moto" | "car" = "moto",
) {
  const year = Number(todayInBrazil().slice(0, 4));
  const base = String(100_000_000 + seed).slice(-9);
  let cnh = completeCnh(base);
  for (let bump = 1; !cnh; bump += 1) cnh = completeCnh(String(Number(base) + bump));
  const motorized = vehicleType !== "bike";
  return {
    vehicleType,
    documentNumber: cnh,
    cpf: completeCpf(base),
    birthDate: "1990-04-15",
    cnhCategory: vehicleType === "car" ? ("AB" as const) : ("A" as const),
    cnhExpiresAt: `${year + 5}-06-30`,
    cnhFirstLicenseAt: "2012-03-10",
    cnhEar: true,
    motoCategoryTwoYears: vehicleType === "moto" ? true : undefined,
    renavam: motorized ? completeRenavam(`0${base}`) : undefined,
    vehicleLicenseYear: motorized ? year : undefined,
    documentPhoto: PIXEL,
    vehiclePhoto: PIXEL,
    selfiePhoto: PIXEL,
    vehicleDocumentPhoto: motorized ? PIXEL : undefined,
  };
}

/** Every checklist item, as the admin ticks them before approving. */
export const FULL_COURIER_CHECKLIST = COURIER_REVIEW_CHECKLIST.map((item) => item.id);
