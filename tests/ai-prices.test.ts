import { describe, expect, it } from "vitest";
import { estimateAiCostUsd } from "../shared/ai-prices";

describe("AI cost estimate", () => {
  it("prices gpt-6.1-terra text with the cached part at the cache rate", () => {
    // 3,000 input tokens (1,000 from cache) + 400 output, the plan's typical assistant message.
    const usd = estimateAiCostUsd("gpt-6.1-terra", { inputTokens: 3000, cachedTokens: 1000, outputTokens: 400 });
    expect(usd).toBeCloseTo((2000 * 1 + 1000 * 0.05 + 400 * 5) / 1_000_000, 10);
  });

  it("prices an image by quality, falling back to medium", () => {
    expect(estimateAiCostUsd("gpt-image-2", { images: 1, imageQuality: "medium" })).toBeCloseTo(0.053);
    expect(estimateAiCostUsd("gpt-image-2", { images: 2, imageQuality: "high" })).toBeCloseTo(0.106);
    expect(estimateAiCostUsd("gpt-image-2.6-sunburst", { images: 1, imageQuality: "low" })).toBeCloseTo(0.0247);
  });

  it("prices transcription by the minute and needs the duration", () => {
    expect(estimateAiCostUsd("whisper-1", { audioSeconds: 30 })).toBeCloseTo(0.003);
    expect(estimateAiCostUsd("whisper-1", { audioSeconds: null })).toBeNull();
  });

  it("returns null for a model without a known price", () => {
    expect(estimateAiCostUsd("some-future-model", { inputTokens: 10, outputTokens: 10 })).toBeNull();
  });
});
