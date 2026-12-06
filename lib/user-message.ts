const TECHNICAL =
  /sql|postgres|drizzle|database|failed query|syntax|typeerror|stack trace|econn|password authentication|jwt|undefined is not|cannot read propert|null is not/i;

const NETWORK =
  /failed to fetch|network request failed|networkerror|network error|load failed|fetch failed|internet_disconnected/i;

export const OFFLINE_MESSAGE =
  "Sem conexão com a internet. Confira sua rede e tente de novo.";

/** True when the request never reached the server (offline, no signal). */
export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("message" in error)) return false;
  return NETWORK.test(String((error as { message: unknown }).message));
}

export const FRIENDLY_FAILURE =
  "Não foi possível concluir agora. Tente de novo em instantes.";

/** One problem found by the input schema (zod), as the server sends it. */
export type ValidationIssue = {
  code?: string;
  message?: string;
  path?: readonly PropertyKey[];
  minimum?: number | bigint;
  maximum?: number | bigint;
  origin?: string;
  type?: string;
};

/** The field, as a person reads it: "Informe o nome de quem recebe." */
const FIELD_NAMES: Record<string, string> = {
  name: "o nome",
  email: "o e-mail",
  phone: "o telefone",
  password: "a senha",
  currentPassword: "a senha atual",
  nextPassword: "a nova senha",
  code: "o código",
  recipientName: "o nome de quem recebe",
  label: "a identificação do endereço",
  street: "a rua",
  number: "o número",
  complement: "o complemento",
  neighborhood: "o bairro",
  city: "a cidade",
  state: "a sigla do estado (UF)",
  postalCode: "o CEP",
  latitude: "o ponto no mapa",
  longitude: "o ponto no mapa",
  subject: "o assunto",
  body: "a mensagem",
};

/** Fields whose shape is fixed: say the shape instead of "confira". */
const FORMAT_HINTS: Record<string, string> = {
  email: "Esse e-mail não parece válido.",
  postalCode: "Informe o CEP com 8 números.",
  state: "Informe a sigla do estado com 2 letras, por exemplo SP.",
  latitude: "Toque em ver no mapa e ajuste o ponto antes de salvar.",
  longitude: "Toque em ver no mapa e ajuste o ponto antes de salvar.",
};

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function fieldIssueMessage(key: string, field: string, issue: ValidationIssue) {
  const isText = (issue.origin ?? issue.type) === "string";
  switch (issue.code) {
    case "too_small": {
      const minimum = Number(issue.minimum ?? 0);
      return isText && minimum > 2
        ? `${capitalize(field)} precisa ter pelo menos ${minimum} caracteres.`
        : `Informe ${field}.`;
    }
    case "too_big":
      return isText
        ? `${capitalize(field)} pode ter no máximo ${Number(issue.maximum)} caracteres.`
        : `Confira ${field}.`;
    case "invalid_type":
      // zod leaves the value out of the issue; a missing one says "received undefined".
      return /undefined|null/.test(issue.message ?? "") ? `Informe ${field}.` : `Confira ${field}.`;
    default:
      return FORMAT_HINTS[key] ?? `Confira ${field}.`;
  }
}

/**
 * The sentence for a failed input check. A rule we wrote in Portuguese
 * (zod "custom") is shown as it is; otherwise the first field we can name
 * says what to fix. Undefined when no field is known.
 */
export function validationIssuesMessage(
  issues: readonly ValidationIssue[] | undefined,
): string | undefined {
  if (!issues?.length) return undefined;
  const custom = issues.find((issue) => issue.code === "custom" && issue.message);
  if (custom) return custom.message;
  for (const issue of issues) {
    const key = [...(issue.path ?? [])]
      .reverse()
      .find((part): part is string => typeof part === "string");
    const field = key ? FIELD_NAMES[key] : undefined;
    if (key && field) return fieldIssueMessage(key, field, issue);
  }
  return undefined;
}

function parsedIssues(text: string): ValidationIssue[] | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed as ValidationIssue[];
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as { issues?: unknown }).issues))
      return (parsed as { issues: ValidationIssue[] }).issues;
  } catch {
    // Not JSON: a sentence already written for people.
  }
  return undefined;
}

function zodMessage(text: string) {
  const blob = text.toLowerCase();
  const looksTechnical =
    blob.includes("invalid_format") ||
    blob.includes("invalid email") ||
    blob.includes('"code"') ||
    blob.startsWith("[") ||
    blob.startsWith("{");
  if (!looksTechnical) return null;
  const named = validationIssuesMessage(parsedIssues(text));
  if (named) return named;
  if (blob.includes("email")) return "Esse e-mail não parece válido.";
  // Only when the dump is about the password: "too_small" alone can be any field.
  if (blob.includes("password") || blob.includes("senha")) {
    return "Confira a senha e tente de novo.";
  }
  return "Confira os dados e tente de novo.";
}

export function friendlyUserMessage(message: string | null | undefined) {
  const text = message?.trim() ?? "";
  if (NETWORK.test(text)) return OFFLINE_MESSAGE;
  if (!text || TECHNICAL.test(text)) return FRIENDLY_FAILURE;
  return zodMessage(text) ?? text;
}

export function userFacingError(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    return friendlyUserMessage(String((error as { message: unknown }).message));
  }
  return FRIENDLY_FAILURE;
}
