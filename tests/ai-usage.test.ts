import { afterEach, describe, expect, it, vi } from "vitest";
import { describeOpenAiFailure, openAiChat, openAiToolStep } from "../server/_core/openai";
import * as db from "../server/db";

const response = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

describe("AI usage recording", () => {
  const previousKey = process.env.OPENAI_API_KEY;
  afterEach(() => {
    vi.restoreAllMocks();
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });

  it("records tokens and cost of an assistant step for the person who asked", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const record = vi.spyOn(db, "recordAiUsage").mockResolvedValue();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      response({
        id: "chatcmpl-1",
        choices: [{ message: { content: "Oi", tool_calls: [] } }],
        usage: {
          prompt_tokens: 3000,
          completion_tokens: 400,
          prompt_tokens_details: { cached_tokens: 1000 },
          completion_tokens_details: { reasoning_tokens: 0 },
        },
      }),
    );
    await openAiToolStep({ model: "gpt-6.1-terra", messages: [], tools: [], usage: { feature: "assistente", userId: 7 } });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: "assistente",
        userId: 7,
        storeId: null,
        model: "gpt-6.1-terra",
        inputTokens: 3000,
        cachedTokens: 1000,
        outputTokens: 400,
        costUsd: "0.004050",
        requestId: "chatcmpl-1",
      }),
    );
    // 0.00405 USD at the plan's 5.543 BRL.
    expect(record.mock.calls[0]?.[0].costBrl).toBe("0.0224");
  });

  it("records an empty reply too, since it was billed", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const record = vi.spyOn(db, "recordAiUsage").mockResolvedValue();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      response({ choices: [{ message: { content: "" } }], usage: { prompt_tokens: 77, completion_tokens: 300 } }),
    );
    await expect(
      openAiChat({ model: "gpt-5-mini", messages: [], maxTokens: 300, usage: { feature: "voz_comando" } }),
    ).rejects.toThrow();
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ feature: "voz_comando", outputTokens: 300 }));
  });

  it("still answers when recording fails", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    vi.spyOn(db, "recordAiUsage").mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      response({ choices: [{ message: { content: "{\"ok\":true}" } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }),
    );
    await expect(
      openAiChat({ model: "gpt-6.1-terra", messages: [], usage: { feature: "anuncio_texto", storeId: 3 } }),
    ).resolves.toBe("{\"ok\":true}");
  });

  it("logs why OpenAI refused a call, without the key", async () => {
    // Production failed with "Não consegui falar com a inteligência artificial"
    // and nothing in the logs said why.
    const line = describeOpenAiFailure(
      401,
      JSON.stringify({ error: { type: "invalid_request_error", code: "invalid_api_key", message: "Incorrect API key provided: sk-proj-abcd1234efgh." } }),
    );
    expect(line).toContain("[AI] OpenAI 401");
    expect(line).toContain("invalid_api_key");
    expect(line).not.toContain("abcd1234");
    expect(describeOpenAiFailure(429, "rate limited")).toBe("[AI] OpenAI 429: rate limited");
  });

  it("writes the refusal reason to the server log", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => JSON.stringify({ error: { type: "insufficient_quota", code: "insufficient_quota", message: "You exceeded your current quota." } }),
    } as Response);
    await expect(openAiChat({ model: "gpt-6.1-terra", messages: [] })).rejects.toThrow();
    expect(logged.mock.calls[0]?.[0]).toContain("[AI] OpenAI 429: insufficient_quota | insufficient_quota");
  });
});

