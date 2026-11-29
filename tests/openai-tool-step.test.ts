import { afterEach, describe, expect, it, vi } from "vitest";
import { openAiToolStep } from "../server/_core/openai";
import {
  ASSISTANT_REASONING_TOKENS,
  ASSISTANT_REPLY_TOKENS,
  DEFAULT_TEXT_MODEL,
  toolReasoningEffort,
} from "../shared/ai-models";

const ok = () =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: "Oi", tool_calls: [] } }] }),
  }) as Response;

describe("assistant OpenAI request", () => {
  const previousKey = process.env.OPENAI_API_KEY;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });

  it("uses gpt-6.1-terra by default, with no reasoning and a 600-token reply", async () => {
    // gpt-6 models reject function tools with reasoning in Chat Completions.
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok());
    expect(DEFAULT_TEXT_MODEL).toBe("gpt-6.1-terra");
    await openAiToolStep({ model: DEFAULT_TEXT_MODEL, messages: [], tools: [] });
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.reasoning_effort).toBe("none");
    expect(body.max_completion_tokens).toBe(ASSISTANT_REPLY_TOKENS);
    expect(ASSISTANT_REPLY_TOKENS).toBe(600);
  });

  it("keeps a short reasoning pass and room to answer on reasoning models", async () => {
    // With gpt-5-mini, less than 2000 tokens was all spent thinking and the reply came back empty.
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok());
    await openAiToolStep({ model: "gpt-5-mini", messages: [], tools: [] });
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.reasoning_effort).toBe("low");
    expect(body.max_completion_tokens).toBe(ASSISTANT_REASONING_TOKENS);
  });

  it("retries without reasoning when the model asks for reasoning_effort 'none'", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () =>
          "Function tools with reasoning_effort are not supported for this model in /v1/chat/completions. To use function tools, use /v1/responses or set reasoning_effort to 'none'.",
      } as Response)
      .mockResolvedValueOnce(ok());
    await openAiToolStep({ model: "some-new-model", messages: [], tools: [] });
    const retry = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(retry.reasoning_effort).toBe("none");
    expect(retry.max_completion_tokens).toBe(ASSISTANT_REPLY_TOKENS);
  });

  it("drops reasoning effort when the model has no reasoning at all", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => "unsupported reasoning_effort",
      } as Response)
      .mockResolvedValueOnce(ok());
    await openAiToolStep({ model: "gpt-4.1-mini", messages: [], tools: [] });
    const retry = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(retry.reasoning_effort).toBeUndefined();
  });

  it("chooses the effort from the model name", () => {
    expect(toolReasoningEffort("gpt-6.1-terra")).toBe("none");
    expect(toolReasoningEffort(" gpt-6-luna ")).toBe("none");
    expect(toolReasoningEffort("gpt-5-mini")).toBe("low");
  });
});
