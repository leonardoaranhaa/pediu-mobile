/** Brazilian CNPJ and CPF check digits, shared by the forms and the server. */

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

/** Mod-11 check digit over `digits` with the given weights. */
function checkDigit(digits: string, weights: number[]) {
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

const CNPJ_FIRST = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_SECOND = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export function isValidCnpj(value: string) {
  const digits = onlyDigits(value);
  if (digits.length !== 14 || /^(\d)\1+$/.test(digits)) return false;
  const first = checkDigit(digits, CNPJ_FIRST);
  const second = checkDigit(digits.slice(0, 12) + first, CNPJ_SECOND);
  return digits.endsWith(`${first}${second}`);
}

export function isValidCpf(value: string) {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;
  const first = checkDigit(digits, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = checkDigit(digits.slice(0, 9) + first, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return digits.endsWith(`${first}${second}`);
}

/** Appends both check digits to the first 12 digits of a CNPJ (test data, scripts). */
export function completeCnpj(base: string) {
  const digits = onlyDigits(base).slice(0, 12).padStart(12, "0");
  const first = checkDigit(digits, CNPJ_FIRST);
  return digits + first + checkDigit(digits + first, CNPJ_SECOND);
}

/** Appends both check digits to the first 9 digits of a CPF (test data, scripts). */
export function completeCpf(base: string) {
  const digits = onlyDigits(base).slice(0, 9).padStart(9, "0");
  const first = checkDigit(digits, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return digits + first + checkDigit(digits + first, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
}

export type TaxIdKind = "cnpj" | "cpf";

/** Why a CNPJ or CPF is not accepted, or null when it is valid. */
export function taxIdProblem(kind: TaxIdKind, value: string): string | null {
  const length = onlyDigits(value).length;
  if (kind === "cnpj") {
    if (length !== 14) return "O CNPJ precisa ter 14 números.";
    return isValidCnpj(value) ? null : "Esse CNPJ não é válido. Confira os números.";
  }
  if (length !== 11) return "O CPF precisa ter 11 números.";
  return isValidCpf(value) ? null : "Esse CPF não é válido. Confira os números.";
}

/** The kind a bare document number implies by its length, or null. */
export function taxIdKindOf(value: string): TaxIdKind | null {
  const length = onlyDigits(value).length;
  return length === 14 ? "cnpj" : length === 11 ? "cpf" : null;
}
