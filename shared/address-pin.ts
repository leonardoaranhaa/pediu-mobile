export const BRAZIL_CENTER = { latitude: -14.235004, longitude: -51.92528 };

export const COUNTRY_PIN_MESSAGE =
  "Esse ponto ficou no meio do Brasil. Confira o CEP, o número e arraste o pino até a porta.";

export const COARSE_PIN_MESSAGE =
  "O mapa achou só a cidade ou o estado. Confira o CEP e o número, depois arraste o pino até a porta.";

export const FAR_FROM_CEP_MESSAGE =
  "O ponto ficou longe da cidade do CEP. Confira o CEP e o número.";

const COARSE_TYPES = new Set([
  "country",
  "state",
  "region",
  "administrative",
  "continent",
]);

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

export function distanceKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
) {
  const earth = 6371;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLng = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.sqrt(a));
}

export function isCountryLevelPin(latitude: number, longitude: number) {
  return distanceKm({ latitude, longitude }, BRAZIL_CENTER) < 25;
}

export type GeocodeHit = {
  latitude: number;
  longitude: number;
  type?: string | null;
  addressType?: string | null;
  road?: string | null;
  boundingSpanKm?: number | null;
};

export function geocodeRejection(
  hit: GeocodeHit,
  cepCity?: { latitude?: number | null; longitude?: number | null } | null,
): string | null {
  if (!Number.isFinite(hit.latitude) || !Number.isFinite(hit.longitude)) {
    return "Não achamos esse endereço. Confira o CEP e o número.";
  }
  if (isCountryLevelPin(hit.latitude, hit.longitude)) return COUNTRY_PIN_MESSAGE;
  const kind = `${hit.type ?? ""} ${hit.addressType ?? ""}`.toLowerCase();
  const coarse = [...COARSE_TYPES].some((type) => kind.includes(type));
  if (coarse && !hit.road) return COARSE_PIN_MESSAGE;
  if ((hit.boundingSpanKm ?? 0) > 80) return COARSE_PIN_MESSAGE;
  const cepLatitude = cepCity?.latitude;
  const cepLongitude = cepCity?.longitude;
  if (
    cepLatitude != null &&
    cepLongitude != null &&
    Number.isFinite(cepLatitude) &&
    Number.isFinite(cepLongitude) &&
    distanceKm(
      { latitude: hit.latitude, longitude: hit.longitude },
      { latitude: cepLatitude, longitude: cepLongitude },
    ) > 40
  ) {
    return FAR_FROM_CEP_MESSAGE;
  }
  return null;
}

export function boundingSpanKm(box: {
  south: number;
  north: number;
  west: number;
  east: number;
}) {
  return distanceKm(
    { latitude: box.south, longitude: box.west },
    { latitude: box.north, longitude: box.east },
  );
}

/**
 * Rough box (south, north, west, east) of each UF, with the islands that
 * belong to it. Used only to refuse a point that is plainly in another state,
 * e.g. an address in São Paulo saved with the point of the previous one in
 * Rio (QA R3-24), so the boxes are generous and a margin is added on top.
 */
const UF_BOXES: Record<string, [number, number, number, number][]> = {
  AC: [[-11.15, -7.11, -73.99, -66.62]],
  AL: [[-10.5, -8.81, -38.24, -35.15]],
  AP: [[-1.24, 4.44, -54.88, -49.87]],
  AM: [[-9.82, 2.25, -73.8, -56.1]],
  BA: [[-18.35, -8.53, -46.62, -37.34]],
  CE: [[-7.86, -2.78, -41.42, -37.25]],
  DF: [[-16.05, -15.5, -48.29, -47.31]],
  ES: [
    [-21.3, -17.89, -41.88, -39.66],
    [-20.6, -20.4, -29.4, -28.8],
  ],
  GO: [[-19.5, -12.39, -53.25, -45.91]],
  MA: [[-10.26, -1.04, -48.76, -41.8]],
  MT: [[-18.04, -7.35, -61.63, -50.22]],
  MS: [[-24.07, -17.17, -58.17, -50.92]],
  MG: [[-22.92, -14.23, -51.05, -39.86]],
  PA: [[-9.84, 2.59, -58.9, -46.06]],
  PB: [[-8.3, -6.03, -38.77, -34.79]],
  PR: [[-26.72, -22.52, -54.62, -48.02]],
  PE: [
    [-9.48, -7.15, -41.36, -34.81],
    [-3.95, -3.75, -32.5, -32.35],
  ],
  PI: [[-10.93, -2.74, -45.99, -40.37]],
  RJ: [[-23.37, -20.76, -44.89, -40.96]],
  RN: [
    [-6.98, -4.83, -38.58, -34.97],
    [-3.9, -3.8, -33.85, -33.75],
  ],
  RS: [[-33.75, -27.08, -57.65, -49.69]],
  RO: [[-13.69, -7.97, -66.81, -59.77]],
  RR: [[-1.58, 5.27, -64.82, -58.89]],
  SC: [[-29.35, -25.96, -53.84, -48.36]],
  SP: [[-25.31, -19.78, -53.11, -44.16]],
  SE: [[-11.57, -9.51, -38.25, -36.39]],
  TO: [[-13.47, -5.17, -50.74, -45.7]],
};

/** About 35 km, so a point near a state border is never refused by mistake. */
const UF_MARGIN = 0.3;

export function pinStateMismatchMessage(state: string) {
  return `O ponto no mapa não fica em ${state.toUpperCase()}. Toque em Ver no mapa e confira o ponto deste endereço antes de salvar.`;
}

/** True only when the point is clearly outside the address's UF. Unknown UFs pass. */
export function isPinOutsideState(state: string, latitude: number, longitude: number) {
  const boxes = UF_BOXES[state.trim().toUpperCase()];
  if (!boxes || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  return !boxes.some(
    ([south, north, west, east]) =>
      latitude >= south - UF_MARGIN &&
      latitude <= north + UF_MARGIN &&
      longitude >= west - UF_MARGIN &&
      longitude <= east + UF_MARGIN,
  );
}
