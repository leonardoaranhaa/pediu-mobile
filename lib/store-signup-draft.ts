/**
 * Draft of the 8-step store sign-up, kept on the phone so that closing the app
 * does not throw away what the merchant typed. Pure helpers only: reading and
 * writing AsyncStorage lives in hooks/use-store-signup-draft.ts.
 *
 * The form asks for no password. The store photo is kept only while it is
 * small; a bigger one is dropped and the merchant is asked to pick it again.
 */

import { isValidCpf, taxIdProblem } from "../shared/br-documents";

export const STORE_SIGNUP_STEPS = [
  "identity",
  "document",
  "address",
  "responsible",
  "delivery",
  "pix",
  "photo",
  "fiscal",
] as const;

export type StoreSignupStep = (typeof STORE_SIGNUP_STEPS)[number];

export const STORE_SIGNUP_STEP_TITLES: Record<StoreSignupStep, string> = {
  identity: "Nome da loja",
  document: "Documento da loja",
  address: "Endereço",
  responsible: "Responsável",
  delivery: "Entrega",
  pix: "Chave PIX",
  photo: "Foto da loja",
  fiscal: "Dados fiscais",
};

export type StoreSignupFields = {
  tradeName: string;
  legalName: string;
  phone: string;
  taxKind: "cnpj" | "cpf";
  taxId: string;
  address: string;
  cep: string;
  door: string;
  city: string;
  storefront: string;
  pin: { latitude: number; longitude: number } | null;
  responsibleName: string;
  responsibleTaxId: string;
  responsiblePhone: string;
  radius: string;
  courierMode: "own" | "pediu";
  minOrder: string;
  deliveryFee: string;
  prepMinutes: string;
  pickup: boolean;
  pixKey: string;
  /** Store photo as a data URL. */
  logo?: string;
  stateRegistration: string;
  cityRegistration: string;
  taxRegime: string;
  cnae: string;
};

export const EMPTY_STORE_SIGNUP: StoreSignupFields = {
  tradeName: "",
  legalName: "",
  phone: "",
  taxKind: "cnpj",
  taxId: "",
  address: "",
  cep: "",
  door: "",
  city: "",
  storefront: "",
  pin: null,
  responsibleName: "",
  responsibleTaxId: "",
  responsiblePhone: "",
  radius: "5",
  courierMode: "pediu",
  minOrder: "0,00",
  deliveryFee: "",
  prepMinutes: "30",
  pickup: false,
  pixKey: "",
  logo: undefined,
  stateRegistration: "",
  cityRegistration: "",
  taxRegime: "",
  cnae: "",
};

/** Store photos longer than this (data URL characters) are not kept in the draft. */
export const DRAFT_PHOTO_LIMIT = 200_000;

/** Wait after the last keystroke before writing the draft. */
export const DRAFT_SAVE_DELAY_MS = 500;

const TEXT_LIMIT = 500;

export type StoreSignupDraft = {
  version: 1;
  step: StoreSignupStep;
  fields: StoreSignupFields;
  /** A photo was chosen but was too big to keep: ask for it again. */
  photoDropped: boolean;
  savedAt: string;
};

/** One draft per account, so a shared phone never shows another person's data. */
export function storeSignupDraftKey(userId: number) {
  return `pediu:store-signup-draft:${userId}`;
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function positiveNumber(value: string) {
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0;
}

/** Whole minutes the store accepts as preparation time. */
function prepMinutesOk(value: string) {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) && Number(trimmed) >= 1 && Number(trimmed) <= 240;
}

/** Why the merchant cannot leave a step yet, or null when it is complete. */
export function storeSignupStepProblem(
  step: StoreSignupStep,
  fields: StoreSignupFields,
): string | null {
  switch (step) {
    case "identity":
      return fields.tradeName.trim().length < 2 ||
        fields.legalName.trim().length < 2 ||
        fields.phone.trim().length < 8
        ? "Informe o nome fantasia, a razão social e o telefone."
        : null;
    case "document":
      return taxIdProblem(fields.taxKind, fields.taxId);
    case "address":
      return !fields.address.trim() || !fields.pin
        ? "Toque em “Ver no mapa” para confirmar o endereço e o pino da loja."
        : null;
    case "responsible":
      if (
        fields.responsibleName.trim().length < 2 ||
        digitsOnly(fields.responsibleTaxId).length !== 11 ||
        fields.responsiblePhone.trim().length < 8
      )
        return "Informe o responsável, o CPF e o celular.";
      return isValidCpf(fields.responsibleTaxId)
        ? null
        : "O CPF do responsável não é válido. Confira os números.";
    case "delivery":
      return !/^\d+([.,]\d{1,2})?$/.test(fields.deliveryFee.trim()) ||
        !positiveNumber(fields.radius) ||
        !prepMinutesOk(fields.prepMinutes)
        ? "Informe a taxa de entrega, o raio e o tempo de preparo. Zero é permitido."
        : null;
    case "pix":
      return fields.pixKey.trim().length < 3
        ? "Informe a chave PIX do repasse."
        : null;
    default:
      // Photo and fiscal data are optional.
      return null;
  }
}

export function storeSignupStepNumber(step: StoreSignupStep) {
  return STORE_SIGNUP_STEPS.indexOf(step) + 1;
}

/** "Você parou no passo 4 de 8: Responsável." */
export function storeSignupStoppedAt(step: StoreSignupStep) {
  return `Você parou no passo ${storeSignupStepNumber(step)} de ${STORE_SIGNUP_STEPS.length}: ${STORE_SIGNUP_STEP_TITLES[step]}.`;
}

/**
 * The draft to store. `photoMissing` carries over a photo that was already
 * dropped, so the request to pick it again survives later saves.
 */
export function buildStoreSignupDraft(
  step: StoreSignupStep,
  fields: StoreSignupFields,
  options: { photoMissing?: boolean; now?: Date } = {},
): StoreSignupDraft {
  const logo = fields.logo;
  const keepPhoto = Boolean(logo) && logo!.length <= DRAFT_PHOTO_LIMIT;
  return {
    version: 1,
    step,
    fields: { ...fields, logo: keepPhoto ? logo : undefined },
    photoDropped: logo ? !keepPhoto : Boolean(options.photoMissing),
    savedAt: (options.now ?? new Date()).toISOString(),
  };
}

function text(source: Record<string, unknown>, key: keyof StoreSignupFields) {
  const value = source[key];
  return typeof value === "string"
    ? value.slice(0, TEXT_LIMIT)
    : (EMPTY_STORE_SIGNUP[key] as string);
}

function pinOf(value: unknown): StoreSignupFields["pin"] {
  if (!value || typeof value !== "object") return null;
  const { latitude, longitude } = value as Record<string, unknown>;
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) return null;
  if (!Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

/**
 * Reads a stored draft back. Anything malformed, from another version or
 * outside the form's own fields is ignored rather than trusted.
 */
export function parseStoreSignupDraft(
  raw: string | null | undefined,
): StoreSignupDraft | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.version !== 1) return null;
  const step = candidate.step as StoreSignupStep;
  if (!STORE_SIGNUP_STEPS.includes(step)) return null;
  const source =
    candidate.fields && typeof candidate.fields === "object"
      ? (candidate.fields as Record<string, unknown>)
      : {};
  const logo =
    typeof source.logo === "string" &&
    source.logo.startsWith("data:image/") &&
    source.logo.length <= DRAFT_PHOTO_LIMIT
      ? source.logo
      : undefined;
  const fields: StoreSignupFields = {
    tradeName: text(source, "tradeName"),
    legalName: text(source, "legalName"),
    phone: text(source, "phone"),
    taxKind: source.taxKind === "cpf" ? "cpf" : "cnpj",
    taxId: text(source, "taxId"),
    address: text(source, "address"),
    cep: text(source, "cep"),
    door: text(source, "door"),
    city: text(source, "city"),
    storefront: text(source, "storefront"),
    pin: pinOf(source.pin),
    responsibleName: text(source, "responsibleName"),
    responsibleTaxId: text(source, "responsibleTaxId"),
    responsiblePhone: text(source, "responsiblePhone"),
    radius: text(source, "radius"),
    courierMode: source.courierMode === "own" ? "own" : "pediu",
    minOrder: text(source, "minOrder"),
    deliveryFee: text(source, "deliveryFee"),
    prepMinutes: text(source, "prepMinutes"),
    pickup: source.pickup === true,
    pixKey: text(source, "pixKey"),
    logo,
    stateRegistration: text(source, "stateRegistration"),
    cityRegistration: text(source, "cityRegistration"),
    taxRegime: text(source, "taxRegime"),
    cnae: text(source, "cnae"),
  };
  return {
    version: 1,
    step,
    fields,
    photoDropped: candidate.photoDropped === true && !logo,
    savedAt:
      typeof candidate.savedAt === "string"
        ? candidate.savedAt
        : new Date(0).toISOString(),
  };
}

/** False for an untouched form, which is not worth saving or offering back. */
export function storeSignupDraftHasProgress(draft: {
  step: StoreSignupStep;
  fields: StoreSignupFields;
  photoDropped?: boolean;
}): boolean {
  if (draft.step !== STORE_SIGNUP_STEPS[0] || draft.photoDropped) return true;
  return (Object.keys(EMPTY_STORE_SIGNUP) as (keyof StoreSignupFields)[]).some(
    (key) =>
      JSON.stringify(draft.fields[key] ?? null) !==
      JSON.stringify(EMPTY_STORE_SIGNUP[key] ?? null),
  );
}

/**
 * The step to reopen: the saved one, unless an earlier required answer is
 * missing, in which case the merchant goes back to that step first.
 */
export function storeSignupResumeStep(draft: StoreSignupDraft): StoreSignupStep {
  const saved = STORE_SIGNUP_STEPS.indexOf(draft.step);
  for (const step of STORE_SIGNUP_STEPS.slice(0, saved)) {
    if (storeSignupStepProblem(step, draft.fields)) return step;
  }
  return draft.step;
}

/** Asks for the store photo again, naming its step, when it was too big to keep. */
export function storeSignupPhotoNotice(draft: StoreSignupDraft): string | null {
  if (!draft.photoDropped || draft.fields.logo) return null;
  return `A foto da loja era grande demais para ficar guardada no celular. Escolha de novo no passo ${storeSignupStepNumber("photo")} (${STORE_SIGNUP_STEP_TITLES.photo}).`;
}
