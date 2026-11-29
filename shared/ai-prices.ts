/**
 * OpenAI list prices used to estimate the cost of each AI call. Sources and
 * dates are in docs/MONETIZACAO.md (section 5); update here when OpenAI
 * changes them. Prices are USD per 1 million tokens unless noted.
 */
export type TokenPrice = { input: number; cachedInput: number; output: number };

export const TEXT_PRICES: Record<string, TokenPrice> = {
  // Plan, section 5.1 (requesty.ai and others, 04/11/2026). Batch is half.
  "gpt-6.1-terra": { input: 1.0, cachedInput: 0.05, output: 5.0 },
  // Plan, section 5.1: sources diverge; treat as an estimate.
  "gpt-6-luna": { input: 0.1, cachedInput: 0.01, output: 0.5 },
  // OpenAI list price at launch (08/2025). Shuts down on 11/12/2026.
  "gpt-5-mini": { input: 0.25, cachedInput: 0.025, output: 2.0 },
};

/** USD per generated image by quality (1024×1024). Plan, section 4.1. */
export const IMAGE_PRICES: Record<string, Partial<Record<"low" | "medium" | "high", number>>> = {
  "gpt-image-2": { medium: 0.053 },
  "gpt-image-2.6-sunburst": { low: 0.0247, medium: 0.045 },
  "gpt-image-2.6-flare": { low: 0.0247, medium: 0.045 },
};

/** USD per minute of audio. */
export const TRANSCRIPTION_PRICES: Record<string, number> = {
  "whisper-1": 0.006,
};

/** PTAX of 27/11/2026, used in the plan. The server can override it with AI_USD_BRL. */
export const DEFAULT_USD_BRL = 5.543;

export type AiUsageTokens = {
  inputTokens?: number;
  cachedTokens?: number;
  outputTokens?: number;
  images?: number;
  imageQuality?: string;
  audioSeconds?: number | null;
};

/** Cost in USD, or null when the model has no known price (tokens are still recorded). */
export function estimateAiCostUsd(model: string, usage: AiUsageTokens): number | null {
  const name = model.trim();
  const text = TEXT_PRICES[name];
  if (text) {
    const cached = Math.max(0, usage.cachedTokens ?? 0);
    const input = Math.max(0, (usage.inputTokens ?? 0) - cached);
    const output = Math.max(0, usage.outputTokens ?? 0);
    return (input * text.input + cached * text.cachedInput + output * text.output) / 1_000_000;
  }
  const image = IMAGE_PRICES[name];
  if (image) {
    const quality = (usage.imageQuality ?? "medium") as "low" | "medium" | "high";
    const each = image[quality] ?? image.medium;
    return each === undefined ? null : each * Math.max(0, usage.images ?? 1);
  }
  const perMinute = TRANSCRIPTION_PRICES[name];
  if (perMinute !== undefined) {
    if (usage.audioSeconds == null) return null;
    return (Math.max(0, usage.audioSeconds) / 60) * perMinute;
  }
  return null;
}
