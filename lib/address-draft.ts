/**
 * The address being typed in Meus endereços, saved on the device so closing
 * and reopening the app does not lose it (QA R3-31). Per account, for a day;
 * cleared when the address is saved or the edit is cancelled.
 */
export type AddressForm = {
  label: string;
  recipientName: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
};

export const EMPTY_ADDRESS_FORM: AddressForm = {
  label: "Casa",
  recipientName: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
  postalCode: "",
};

export type CepFields = Pick<AddressForm, "street" | "neighborhood" | "city" | "state">;
const CEP_FIELDS: (keyof CepFields)[] = ["street", "neighborhood", "city", "state"];

/**
 * The form after a CEP lookup. A field the person typed stays; a field that is
 * empty or still holds what the previous CEP filled takes the new CEP's value,
 * so changing a Rio CEP to a São Paulo one does not keep "Rio de Janeiro"
 * (QA R4-17). `previous` is what the last lookup (or the saved address) filled.
 */
export function applyCepPlace(
  current: AddressForm,
  place: Partial<CepFields>,
  previous?: Partial<CepFields> | null,
): AddressForm {
  const next = { ...current };
  for (const key of CEP_FIELDS) {
    const fromPreviousCep = Boolean(previous?.[key]) && current[key] === previous?.[key];
    if (fromPreviousCep) next[key] = place[key] || "";
    else if (!current[key]) next[key] = place[key] || "";
  }
  return next;
}

const FIELDS = Object.keys(EMPTY_ADDRESS_FORM) as (keyof AddressForm)[];

export type AddressDraft = {
  form: AddressForm;
  editingId: number | null;
  pin: { latitude: number; longitude: number } | null;
  /** CEP the pin was placed for (QA R3-24): a pin never outlives its CEP. */
  pinCep: string | null;
  savedAt: number;
};

export const ADDRESS_DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const addressDraftKey = (userId: number) => `pediu:address-draft:user:${userId}:v1`;

/** True when the form differs from the empty one (which starts with "Casa"). */
export function addressFormChanged(form: AddressForm) {
  return FIELDS.some((field) => form[field].trim() !== EMPTY_ADDRESS_FORM[field]);
}

/** The saved draft, or null when there is none, it is old or it is broken. */
export function parseAddressDraft(raw: string | null | undefined, now = Date.now()): AddressDraft | null {
  if (!raw) return null;
  let value: Partial<AddressDraft>;
  try {
    value = JSON.parse(raw) as Partial<AddressDraft>;
  } catch {
    return null;
  }
  if (!value || typeof value !== "object" || !value.form || typeof value.form !== "object") return null;
  if (typeof value.savedAt !== "number" || now - value.savedAt > ADDRESS_DRAFT_MAX_AGE_MS) return null;
  const saved = value.form as Partial<Record<keyof AddressForm, unknown>>;
  const form = { ...EMPTY_ADDRESS_FORM };
  for (const field of FIELDS) {
    const text = saved[field];
    if (typeof text === "string") form[field] = text.slice(0, 200);
  }
  const editingId =
    typeof value.editingId === "number" && Number.isInteger(value.editingId) && value.editingId > 0 ? value.editingId : null;
  const point = value.pin;
  const pinCep = typeof value.pinCep === "string" ? value.pinCep : null;
  const pinOk =
    point != null &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    pinCep !== null &&
    pinCep === form.postalCode.replace(/\D/g, "");
  if (!addressFormChanged(form) && editingId === null) return null;
  return {
    form,
    editingId,
    pin: pinOk ? { latitude: point.latitude, longitude: point.longitude } : null,
    pinCep: pinOk ? pinCep : null,
    savedAt: value.savedAt,
  };
}
