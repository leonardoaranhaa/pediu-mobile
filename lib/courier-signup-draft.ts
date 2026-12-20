/**
 * Draft of the courier sign-up, kept on the phone so that closing the app
 * does not throw away what the courier typed. Pure helpers only: reading and
 * writing AsyncStorage lives in hooks/use-courier-signup-draft.ts.
 *
 * Only the typed answers are kept. The CNH photo, the vehicle document, the
 * vehicle photo and the selfie are documents and never stay on the phone: the draft remembers only
 * which ones were already picked, so the courier is asked to pick them again.
 */

export type CourierVehicle = "bike" | "moto" | "car";

export type CourierSignupFields = {
  vehicleType: CourierVehicle;
  phone: string;
  documentNumber: string;
  vehiclePlate: string;
  pixKey: string;
  workArea: string;
  workHours: string;
  cpf: string;
  /** dd/mm/aaaa as typed */
  birthDate: string;
  cnhCategory: string;
  /** dd/mm/aaaa as typed */
  cnhExpiresAt: string;
  /** dd/mm/aaaa as typed */
  cnhFirstLicenseAt: string;
  /** "sim", "nao" or "" */
  cnhEar: string;
  /** "sim" or "" */
  motoCategoryTwoYears: string;
  renavam: string;
  vehicleLicenseYear: string;
  /** "sim", "nao" or "" */
  ownVehicle: string;
  vehicleOwnerName: string;
};

export type CourierSignupPhoto = "document" | "vehicleDocument" | "vehicle" | "selfie";

export const COURIER_SIGNUP_PHOTO_TITLES: Record<CourierSignupPhoto, string> = {
  document: "a foto da CNH",
  vehicleDocument: "a foto do documento do veículo",
  vehicle: "a foto do veículo",
  selfie: "a sua selfie",
};

export const EMPTY_COURIER_SIGNUP: CourierSignupFields = {
  vehicleType: "bike",
  phone: "",
  documentNumber: "",
  vehiclePlate: "",
  pixKey: "",
  workArea: "",
  workHours: "",
  cpf: "",
  birthDate: "",
  cnhCategory: "",
  cnhExpiresAt: "",
  cnhFirstLicenseAt: "",
  cnhEar: "",
  motoCategoryTwoYears: "",
  renavam: "",
  vehicleLicenseYear: "",
  ownVehicle: "",
  vehicleOwnerName: "",
};

export type CourierSignupDraft = {
  version: 1;
  fields: CourierSignupFields;
  /** Photos picked before the app closed. Not stored: they have to be picked again. */
  photosToRepeat: CourierSignupPhoto[];
  savedAt: string;
};

const TEXT_LIMIT = 255;
const PHOTOS: CourierSignupPhoto[] = ["document", "vehicleDocument", "vehicle", "selfie"];

/** One draft per account, so a shared phone never shows another person's data. */
export function courierSignupDraftKey(userId: number) {
  return `pediu:courier-signup-draft:${userId}`;
}

/**
 * The draft to store. `photosPicked` are the photos on screen now;
 * `photosToRepeat` the ones a previous draft still asks for.
 */
export function buildCourierSignupDraft(
  fields: CourierSignupFields,
  options: {
    photosPicked?: CourierSignupPhoto[];
    photosToRepeat?: CourierSignupPhoto[];
    now?: Date;
  } = {},
): CourierSignupDraft {
  const repeat = new Set([...(options.photosPicked ?? []), ...(options.photosToRepeat ?? [])]);
  return {
    version: 1,
    fields: { ...fields },
    photosToRepeat: PHOTOS.filter((photo) => repeat.has(photo)),
    savedAt: (options.now ?? new Date()).toISOString(),
  };
}

function text(source: Record<string, unknown>, key: Exclude<keyof CourierSignupFields, "vehicleType">) {
  const value = source[key];
  return typeof value === "string" ? value.slice(0, TEXT_LIMIT) : EMPTY_COURIER_SIGNUP[key];
}

/**
 * Reads a stored draft back. Anything malformed, from another version or
 * outside the form's own fields (a photo included) is ignored rather than trusted.
 */
export function parseCourierSignupDraft(raw: string | null | undefined): CourierSignupDraft | null {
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
  const source =
    candidate.fields && typeof candidate.fields === "object"
      ? (candidate.fields as Record<string, unknown>)
      : {};
  const vehicleType: CourierVehicle =
    source.vehicleType === "moto" || source.vehicleType === "car" ? source.vehicleType : "bike";
  const repeat = Array.isArray(candidate.photosToRepeat) ? candidate.photosToRepeat : [];
  return {
    version: 1,
    fields: {
      vehicleType,
      phone: text(source, "phone"),
      documentNumber: text(source, "documentNumber"),
      vehiclePlate: text(source, "vehiclePlate"),
      pixKey: text(source, "pixKey"),
      workArea: text(source, "workArea"),
      workHours: text(source, "workHours"),
      cpf: text(source, "cpf"),
      birthDate: text(source, "birthDate"),
      cnhCategory: text(source, "cnhCategory"),
      cnhExpiresAt: text(source, "cnhExpiresAt"),
      cnhFirstLicenseAt: text(source, "cnhFirstLicenseAt"),
      cnhEar: text(source, "cnhEar"),
      motoCategoryTwoYears: text(source, "motoCategoryTwoYears"),
      renavam: text(source, "renavam"),
      vehicleLicenseYear: text(source, "vehicleLicenseYear"),
      ownVehicle: text(source, "ownVehicle"),
      vehicleOwnerName: text(source, "vehicleOwnerName"),
    },
    photosToRepeat: PHOTOS.filter((photo) => repeat.includes(photo)),
    savedAt: typeof candidate.savedAt === "string" ? candidate.savedAt : new Date(0).toISOString(),
  };
}

/**
 * False for an untouched form, which is not worth saving or offering back.
 * `accountPhone` is the phone the account already has: the form fills it in
 * by itself, so it alone is not progress.
 */
export function courierSignupDraftHasProgress(
  draft: { fields: CourierSignupFields; photosToRepeat?: CourierSignupPhoto[] },
  accountPhone = "",
): boolean {
  if (draft.photosToRepeat?.length) return true;
  return (Object.keys(EMPTY_COURIER_SIGNUP) as (keyof CourierSignupFields)[]).some((key) => {
    const value = draft.fields[key].trim();
    if (key === "phone") return value !== "" && value !== accountPhone.trim();
    return value !== EMPTY_COURIER_SIGNUP[key];
  });
}

/** "Escolha de novo a foto da CNH e a sua foto." — null when no photo has to be picked again. */
export function courierSignupPhotoNotice(photos: CourierSignupPhoto[]): string | null {
  if (!photos.length) return null;
  const names = PHOTOS.filter((photo) => photos.includes(photo)).map(
    (photo) => COURIER_SIGNUP_PHOTO_TITLES[photo],
  );
  const list =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
  return `Por segurança, as fotos dos documentos não ficam guardadas no celular. Escolha de novo ${list}.`;
}
