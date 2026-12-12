import { APICallError } from "ai";
import { MockLanguageModelV4, simulateReadableStream } from "ai/test";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { LlmGatewayService } from "./llm-gateway.js";

function createTextModel(text: string): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 6, text: 6, reasoning: undefined },
      },
      warnings: [],
    }),
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "text-start", id: "t1" },
          { type: "text-delta", id: "t1", delta: text },
          { type: "text-end", id: "t1" },
          {
            type: "finish",
            finishReason: { unified: "stop", raw: "stop" },
            usage: {
              inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
              outputTokens: { total: 6, text: 6, reasoning: undefined },
            },
          },
        ],
      }),
    }),
  });
}

describe("B1.4 Starter LlmGatewayService (AI SDK v7)", () => {
  it("falls back automatically when primary model returns 429 or times out", async () => {
    const gateway = new LlmGatewayService({
      baseURL: "https://example.invalid/v1",
      apiKey: "sk-starter-test",
      primaryModel: "primary-model",
      fallbackModel: "fallback-model",
      modelResolver: (modelId) => {
        if (modelId === "primary-model") {
          return new MockLanguageModelV4({
            doGenerate: async () => {
              throw new APICallError({
                message: "Too many requests",
                url: "https://example.invalid/v1/chat/completions",
                requestBodyValues: {},
                statusCode: 429,
                isRetryable: true,
              });
            },
          });
        }
        return createTextModel("Fallback success");
      },
    });

    const res = await gateway.generateText({ prompt: "Hello" });
    expect(res.text).toBe("Fallback success");
    expect(res.model).toBe("fallback-model");
    expect(res.fallbackUsed).toBe(true);
  });

  it("validates structured Output.object with Zod v4", async () => {
    const Schema = z.object({ title: z.string(), score: z.number().int() });
    const gateway = new LlmGatewayService({
      baseURL: "https://example.invalid/v1",
      apiKey: "sk-starter-test",
      primaryModel: "primary-model",
      fallbackModel: "fallback-model",
      modelResolver: () => createTextModel(JSON.stringify({ title: "OK", score: 95 })),
    });

    const structured = await gateway.generateStructured({
      schema: Schema,
      prompt: "Return JSON",
    });
    expect(structured.object).toEqual({ title: "OK", score: 95 });
  });
});
