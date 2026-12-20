/**
 * Plate lookup (Consulta de Placa, consultadeplaca.net): brand, model, colour
 * and theft or restriction flags for a plate, so the team can compare them
 * with the vehicle photo. Each found or not-found lookup costs R$ 0,07 from a
 * prepaid balance; a failure costs nothing.
 *
 * Off until CDP_API_KEY is set on the server. Without the key nothing is sent
 * anywhere and the admin screen says the lookup is not configured. Only the
 * plate is sent: no name, CPF or other personal data.
 */
import { randomUUID } from "node:crypto";

const ENDPOINT = "https://consultadeplaca.net/api/v1/lookups";
const TIMEOUT_MS = 8_000;

export type PlateLookupResult =
  | { status: "not_configured" }
  | {
      status: "found";
      plate: string;
      brand: string | null;
      model: string | null;
      color: string | null;
      modelYear: number | null;
      type: string | null;
      city: string | null;
      state: string | null;
      theft: boolean | null;
      lien: boolean | null;
      administrative: boolean | null;
      judicial: boolean | null;
      lookupId: string | null;
    }
  | { status: "not_found"; plate: string; lookupId: string | null }
  | { status: "failed"; plate: string; code: string; detail: string };

type FetchLike = typeof fetch;

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function flag(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function year(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 1900 ? parsed : null;
}

/** Reads the API's 201 body into what the admin screen shows. */
export function parsePlateLookup(plate: string, body: unknown): PlateLookupResult {
  const data = (body ?? {}) as Record<string, unknown>;
  const lookupId = text(data.id);
  if (data.result === "not_found") return { status: "not_found", plate, lookupId };
  const vehicle = data.vehicle as Record<string, unknown> | null | undefined;
  if (data.result !== "found" || !vehicle)
    return { status: "failed", plate, code: "unexpected_response", detail: "Resposta inesperada da consulta." };
  const restrictions = (vehicle.restrictions ?? {}) as Record<string, unknown>;
  return {
    status: "found",
    plate,
    brand: text(vehicle.brand),
    model: text(vehicle.model),
    color: text(vehicle.color),
    modelYear: year(vehicle.model_year),
    type: text(vehicle.type),
    city: text(vehicle.city),
    state: text(vehicle.state),
    theft: flag(vehicle.theft),
    lien: flag(restrictions.lien),
    administrative: flag(restrictions.administrative),
    judicial: flag(restrictions.judicial),
    lookupId,
  };
}

/** Looks the plate up. Never throws: a failure comes back as status "failed". */
export async function lookupPlate(
  plate: string,
  options: { apiKey?: string; fetchImpl?: FetchLike } = {},
): Promise<PlateLookupResult> {
  const apiKey = options.apiKey ?? process.env.CDP_API_KEY;
  if (!apiKey) return { status: "not_configured" };
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify({ plate }),
      signal: controller.signal,
    });
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (response.status === 201 || response.status === 200) return parsePlateLookup(plate, body);
    return {
      status: "failed",
      plate,
      code: text(body?.code) ?? `http_${response.status}`,
      detail: text(body?.detail) ?? "A consulta de placa não respondeu.",
    };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      status: "failed",
      plate,
      code: aborted ? "timeout" : "network_error",
      detail: aborted ? "A consulta de placa demorou demais." : "Não deu para falar com a consulta de placa.",
    };
  } finally {
    clearTimeout(timer);
  }
}
