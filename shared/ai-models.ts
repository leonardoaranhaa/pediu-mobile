/**
 * Default OpenAI models. Admin → Inteligência can override them per platform;
 * these apply when nothing is saved. gpt-5-mini shuts down on 11/12/2026
 * (OpenAI /v1/models shutdown_date), hence gpt-6.1-terra.
 */
export const DEFAULT_TEXT_MODEL = "gpt-6.1-terra";
export const DEFAULT_IMAGE_MODEL = "gpt-image-2";
export const DEFAULT_SPEECH_MODEL = "whisper-1";

export type ToolReasoningEffort = "none" | "low";

/**
 * Chat Completions accepts function tools on gpt-6 models only without
 * reasoning ("set reasoning_effort to 'none'"); older reasoning models such as
 * gpt-5-mini keep a short reasoning pass.
 */
export function toolReasoningEffort(model: string): ToolReasoningEffort {
  return /^gpt-6/i.test(model.trim()) ? "none" : "low";
}

/** Reply budget without reasoning. The monetization plan caps assistant replies at 600 tokens. */
export const ASSISTANT_REPLY_TOKENS = 600;
/** Reasoning models spend part of max_completion_tokens thinking; below this they answer empty. */
export const ASSISTANT_REASONING_TOKENS = 2000;

export function assistantMaxCompletionTokens(effort: ToolReasoningEffort | undefined): number {
  return effort === "none" ? ASSISTANT_REPLY_TOKENS : ASSISTANT_REASONING_TOKENS;
}
