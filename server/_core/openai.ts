import { assistantMaxCompletionTokens, toolReasoningEffort } from "../../shared/ai-models";
import { DEFAULT_USD_BRL, estimateAiCostUsd, type AiUsageTokens } from "../../shared/ai-prices";
import type { AiUsage } from "../../drizzle/schema";

const OPENAI_API = "https://api.openai.com/v1";

export function openAiKey() {
  return process.env.OPENAI_API_KEY?.trim() ?? "";
}

export function openAiConfigured() {
  return openAiKey().length > 0;
}

/** Who triggered an AI call, so its cost can be attributed per feature, user and store. */
export type AiUsageContext = {
  feature: AiUsage["feature"];
  userId?: number | null;
  storeId?: number | null;
};

type ChatUsage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
  completion_tokens_details?: { reasoning_tokens?: number };
};

function chatTokens(usage?: ChatUsage) {
  return {
    inputTokens: usage?.prompt_tokens ?? 0,
    cachedTokens: usage?.prompt_tokens_details?.cached_tokens ?? 0,
    outputTokens: usage?.completion_tokens ?? 0,
    reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens ?? 0,
  };
}

/**
 * Records one AI call in pediu_ai_usage. Best effort: a failure here is
 * logged and never reaches the person who asked for the answer.
 */
async function recordUsage(
  context: AiUsageContext | undefined,
  model: string,
  tokens: AiUsageTokens & { reasoningTokens?: number },
  requestId?: string | null,
) {
  if (!context) return;
  try {
    const usd = estimateAiCostUsd(model, tokens);
    const rate = Number(process.env.AI_USD_BRL) > 0 ? Number(process.env.AI_USD_BRL) : DEFAULT_USD_BRL;
    const { recordAiUsage } = await import("../db");
    await recordAiUsage({
      userId: context.userId ?? null,
      storeId: context.storeId ?? null,
      feature: context.feature,
      model,
      inputTokens: tokens.inputTokens ?? 0,
      cachedTokens: tokens.cachedTokens ?? 0,
      outputTokens: tokens.outputTokens ?? 0,
      reasoningTokens: tokens.reasoningTokens ?? 0,
      images: tokens.images ?? 0,
      audioSeconds: tokens.audioSeconds == null ? null : tokens.audioSeconds.toFixed(2),
      costUsd: usd == null ? null : usd.toFixed(6),
      costBrl: usd == null ? null : (usd * rate).toFixed(4),
      requestId: requestId ?? null,
    });
  } catch (error) {
    console.warn("[AI] Could not record usage", error instanceof Error ? error.message : error);
  }
}

export const AI_UNAVAILABLE =
  "A inteligência artificial ainda não está disponível. Os atalhos continuam funcionando.";

/**
 * Logs why OpenAI refused a call (status, error type and code, short message),
 * so a bad key, missing credit or blocked model shows up in the server logs.
 * Anything that looks like an API key is masked.
 */
export function describeOpenAiFailure(status: number, body: string): string {
  let detail = body;
  try {
    const parsed = JSON.parse(body) as { error?: { type?: string; code?: string; message?: string } };
    if (parsed.error) {
      detail = [parsed.error.type, parsed.error.code, parsed.error.message].filter(Boolean).join(" | ");
    }
  } catch {
    // Not JSON: keep the raw text.
  }
  const masked = detail.replace(/\b(sk|rk)-[A-Za-z0-9_*-]{4,}/g, "$1-***").replace(/\s+/g, " ").trim();
  return `[AI] OpenAI ${status}: ${masked.slice(0, 240)}`;
}

async function logOpenAiFailure(path: string, response: Response) {
  const body = await response.text().catch(() => "");
  console.error(`${describeOpenAiFailure(response.status, body)} (${path})`);
  return body;
}

async function openAiFetch(path: string, init: RequestInit) {
  const key = openAiKey();
  if (!key) throw new Error(AI_UNAVAILABLE);
  const response = await fetch(`${OPENAI_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    await logOpenAiFailure(path, response);
    throw new Error("Não consegui falar com a inteligência artificial agora. Tente de novo.");
  }
  return response;
}

export async function openAiChat(input: {
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  jsonSchema?: {
    name: string;
    schema: Record<string, unknown>;
  };
  maxTokens?: number;
  usage?: AiUsageContext;
}) {
  const response = await openAiFetch("/chat/completions", {
    method: "POST",
    body: JSON.stringify({
      model: input.model,
      messages: input.messages,
      max_completion_tokens: input.maxTokens ?? 800,
      ...(input.jsonSchema
        ? {
            response_format: {
              type: "json_schema",
              json_schema: {
                name: input.jsonSchema.name,
                strict: true,
                schema: input.jsonSchema.schema,
              },
            },
          }
        : {}),
    }),
  });
  const payload = (await response.json()) as {
    id?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    usage?: ChatUsage;
  };
  // Recorded before checking the answer: an empty reply is billed too.
  await recordUsage(input.usage, input.model, chatTokens(payload.usage), payload.id);
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Não consegui entender a resposta. Tente de novo.");
  }
  return content;
}

export type OpenAiToolCall = {
  id: string;
  name: string;
  arguments: string;
};

export { ASSISTANT_REPLY_TOKENS as ASSISTANT_MAX_COMPLETION_TOKENS } from "../../shared/ai-models";

async function postToolStep(body: Record<string, unknown>) {
  return fetch(`${OPENAI_API}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openAiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
}

export async function openAiToolStep(input: {
  model: string;
  messages: Array<Record<string, unknown>>;
  tools: Array<{
    type: "function";
    function: { name: string; description: string; parameters: Record<string, unknown> };
  }>;
  usage?: AiUsageContext;
}) {
  if (!openAiConfigured()) throw new Error(AI_UNAVAILABLE);
  const effort = toolReasoningEffort(input.model);
  const body: Record<string, unknown> = {
    model: input.model,
    messages: input.messages,
    tools: input.tools,
    tool_choice: "auto",
    max_completion_tokens: assistantMaxCompletionTokens(effort),
    reasoning_effort: effort,
  };
  let response = await postToolStep(body);
  if (!response.ok && response.status === 400) {
    const detail = await response.text();
    console.warn(`${describeOpenAiFailure(400, detail)} (/chat/completions tools)`);
    if (/reasoning/i.test(detail)) {
      // Models that take tools only without reasoning say "set reasoning_effort
      // to 'none'"; models with no reasoning at all reject the field.
      if (/'none'/.test(detail) && body.reasoning_effort !== "none") {
        body.reasoning_effort = "none";
        body.max_completion_tokens = assistantMaxCompletionTokens("none");
      } else {
        delete body.reasoning_effort;
      }
      response = await postToolStep(body);
    } else {
      throw new Error("Não consegui falar com a inteligência artificial agora. Tente de novo.");
    }
  }
  if (!response.ok) {
    await logOpenAiFailure("/chat/completions tools", response);
    throw new Error("Não consegui falar com a inteligência artificial agora. Tente de novo.");
  }
  const payload = (await response.json()) as {
    id?: string;
    usage?: ChatUsage;
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          id?: string;
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
  };
  await recordUsage(input.usage, input.model, chatTokens(payload.usage), payload.id);
  const message = payload.choices?.[0]?.message;
  const toolCalls = (message?.tool_calls ?? [])
    .map((call) => ({
      id: call.id ?? "",
      name: call.function?.name ?? "",
      arguments: call.function?.arguments ?? "{}",
    }))
    .filter((call) => call.id && call.name);
  return {
    content: typeof message?.content === "string" ? message.content : null,
    toolCalls,
  };
}

export async function openAiImage(input: {
  model: string;
  prompt: string;
  quality: string;
  usage?: AiUsageContext;
}) {
  const response = await openAiFetch("/images/generations", {
    method: "POST",
    body: JSON.stringify({
      model: input.model,
      prompt: input.prompt,
      size: "1024x1024",
      quality: input.quality,
      n: 1,
    }),
  });
  const payload = (await response.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  await recordUsage(input.usage, input.model, {
    images: payload.data?.length ?? 0,
    imageQuality: input.quality,
    inputTokens: payload.usage?.input_tokens ?? 0,
    outputTokens: payload.usage?.output_tokens ?? 0,
  });
  const image = payload.data?.[0];
  if (image?.b64_json) return `data:image/png;base64,${image.b64_json}`;
  if (image?.url) return image.url;
  throw new Error("Não consegui criar a imagem agora.");
}

export async function openAiTranscribe(input: {
  audio: Buffer;
  mimeType: string;
  model: string;
  usage?: AiUsageContext;
}) {
  const form = new FormData();
  const extension = input.mimeType.includes("wav")
    ? "wav"
    : input.mimeType.includes("mpeg")
      ? "mp3"
      : "m4a";
  form.append(
    "file",
    new Blob([new Uint8Array(input.audio)], { type: input.mimeType }),
    `audio.${extension}`,
  );
  form.append("model", input.model);
  form.append("language", "pt");
  // whisper-1 reports the audio length only in verbose_json; it is billed per minute.
  if (input.model === "whisper-1") form.append("response_format", "verbose_json");
  const response = await openAiFetch("/audio/transcriptions", {
    method: "POST",
    body: form,
  });
  const payload = (await response.json()) as {
    text?: string;
    duration?: number;
    usage?: { input_tokens?: number; output_tokens?: number; seconds?: number };
  };
  await recordUsage(input.usage, input.model, {
    audioSeconds: payload.duration ?? payload.usage?.seconds ?? null,
    inputTokens: payload.usage?.input_tokens ?? 0,
    outputTokens: payload.usage?.output_tokens ?? 0,
  });
  if (!payload.text?.trim()) {
    throw new Error("Não consegui ouvir o áudio. Digite o pedido ou use um atalho.");
  }
  return payload.text.trim();
}

export async function openAiFlagged(text: string) {
  if (!openAiConfigured()) return false;
  try {
    const response = await openAiFetch("/moderations", {
      method: "POST",
      body: JSON.stringify({ model: "omni-moderation-latest", input: text.slice(0, 4000) }),
    });
    const payload = (await response.json()) as {
      results?: Array<{ flagged?: boolean }>;
    };
    return Boolean(payload.results?.[0]?.flagged);
  } catch {
    return false;
  }
}
