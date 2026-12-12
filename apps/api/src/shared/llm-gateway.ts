import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import {
  APICallError,
  generateText as aiGenerateText,
  streamText as aiStreamText,
  type LanguageModel,
  type ModelMessage,
  Output,
  RetryError,
} from "ai";
import type { z } from "zod";
import type { AppEnv } from "../config/env.js";
import { AppError } from "./errors.js";

export interface LlmGatewayLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

export interface LlmTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface LlmGatewayOptions {
  baseURL: string;
  apiKey: string;
  primaryModel: string;
  fallbackModel: string;
  timeoutMs?: number;
  logger?: LlmGatewayLogger;
  modelResolver?: (modelId: string) => LanguageModel;
}

export interface BaseLlmRequest {
  system?: string;
  prompt?: string;
  messages?: ModelMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  abortSignal?: AbortSignal;
  model?: string;
}

export interface GenerateTextResult {
  text: string;
  model: string;
  fallbackUsed: boolean;
  latencyMs: number;
  usage: LlmTokenUsage;
}

export interface GenerateStructuredResult<T> {
  object: T;
  model: string;
  fallbackUsed: boolean;
  latencyMs: number;
  usage: LlmTokenUsage;
}

export interface StreamTextGatewayResult {
  textStream: AsyncIterable<string>;
  getMetadata: () => { model: string; fallbackUsed: boolean; latencyMs: number };
}

export interface StreamStructuredGatewayResult<T> {
  partialOutputStream: AsyncIterable<unknown>;
  finalOutput: Promise<T>;
  getMetadata: () => { model: string; fallbackUsed: boolean; latencyMs: number };
}

function normalizeUsage(usage?: {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}): LlmTokenUsage {
  const inputTokens = usage?.inputTokens ?? 0;
  const outputTokens = usage?.outputTokens ?? 0;
  const totalTokens = usage?.totalTokens ?? inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

function composeAbortSignal(timeoutMs: number, externalSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!externalSignal) return timeoutSignal;
  return AbortSignal.any([timeoutSignal, externalSignal]);
}

function describeErrorSafe(error: unknown): string {
  if (APICallError.isInstance(error)) {
    return `APICallError(status=${error.statusCode ?? "unknown"})`;
  }
  if (RetryError.isInstance(error)) {
    return `RetryError(${error.reason})`;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message.slice(0, 120)}`;
  }
  return "UnknownLlmError";
}

function shouldFallback(error: unknown, externalSignal?: AbortSignal): boolean {
  if (externalSignal?.aborted) {
    return false;
  }
  if (APICallError.isInstance(error)) {
    const status = error.statusCode;
    return status === undefined || status === 408 || status === 429 || status >= 500;
  }
  if (RetryError.isInstance(error)) {
    return true;
  }
  if (error instanceof Error) {
    const name = error.name.toLowerCase();
    const msg = error.message.toLowerCase();
    if (
      name.includes("timeout") ||
      name.includes("abort") ||
      msg.includes("429") ||
      msg.includes("rate limit") ||
      msg.includes("timeout") ||
      msg.includes("timed out") ||
      msg.includes("econnreset") ||
      msg.includes("fetch failed") ||
      msg.includes("503") ||
      msg.includes("502")
    ) {
      return true;
    }
  }
  return false;
}

function buildPromptParams(
  input: BaseLlmRequest,
): { system?: string; messages: ModelMessage[] } | { system?: string; prompt: string } {
  if (input.messages && input.messages.length > 0) {
    return { system: input.system, messages: input.messages };
  }
  return { system: input.system, prompt: input.prompt ?? "" };
}

/**
 * 统一多模型 AI 网关（基于 Vercel AI SDK v7，100% 领域无关）：
 * - 支持文本、流式、结构化对象（Output.object）
 * - 超时预算 + 外部 AbortSignal 联动止损 + 主备自动降级 + 脱敏日志
 */
export class LlmGatewayService {
  private readonly defaultTimeoutMs: number;
  private readonly resolveModel: (modelId: string) => LanguageModel;

  constructor(private readonly options: LlmGatewayOptions) {
    this.defaultTimeoutMs = options.timeoutMs ?? 25_000;

    if (options.modelResolver) {
      this.resolveModel = options.modelResolver;
    } else {
      const provider = createOpenAICompatible({
        name: "llm-gateway",
        baseURL: options.baseURL,
        apiKey: options.apiKey,
        includeUsage: true,
      });
      this.resolveModel = (modelId: string) => {
        if (!options.apiKey) {
          throw new AppError(
            503,
            "LLM_NOT_CONFIGURED",
            "LLM_API_KEY is not configured on the server",
          );
        }
        return provider.chatModel(modelId);
      };
    }
  }

  private getModelChain(requestedModel?: string): string[] {
    const primary = requestedModel?.trim() || this.options.primaryModel;
    const fallback = this.options.fallbackModel.trim();
    if (fallback && fallback !== primary) {
      return [primary, fallback];
    }
    return [primary];
  }

  private async executeWithFallback<T>(params: {
    operation: "generateText" | "generateStructured";
    input: BaseLlmRequest;
    run: (
      model: LanguageModel,
      abortSignal: AbortSignal,
    ) => Promise<{
      value: T;
      usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
    }>;
  }): Promise<{
    value: T;
    model: string;
    fallbackUsed: boolean;
    latencyMs: number;
    usage: LlmTokenUsage;
  }> {
    const models = this.getModelChain(params.input.model);
    const timeoutMs = params.input.timeoutMs ?? this.defaultTimeoutMs;
    const startedAt = Date.now();
    let lastError: unknown;

    for (let idx = 0; idx < models.length; idx += 1) {
      const modelId = models[idx] as string;
      const isFallback = idx > 0;
      const attemptStart = Date.now();

      try {
        const { value, usage: rawUsage } = await params.run(
          this.resolveModel(modelId),
          composeAbortSignal(timeoutMs, params.input.abortSignal),
        );

        const latencyMs = Date.now() - startedAt;
        const usage = normalizeUsage(rawUsage);
        this.options.logger?.info(
          {
            operation: params.operation,
            model: modelId,
            fallbackUsed: isFallback,
            latencyMs,
            ...usage,
          },
          `LLM ${params.operation} completed`,
        );

        return { value, model: modelId, fallbackUsed: isFallback, latencyMs, usage };
      } catch (error) {
        lastError = error;
        if (error instanceof AppError) throw error;

        const canRetryWithFallback =
          idx < models.length - 1 && shouldFallback(error, params.input.abortSignal);
        this.options.logger?.warn(
          {
            operation: params.operation,
            model: modelId,
            latencyMs: Date.now() - attemptStart,
            willFallback: canRetryWithFallback,
            reason: describeErrorSafe(error),
          },
          `LLM ${params.operation} attempt failed`,
        );

        if (!canRetryWithFallback) break;
      }
    }

    throw new AppError(
      502,
      "LLM_UPSTREAM_FAILED",
      `LLM ${params.operation} failed after ${models.length} attempt(s): ${describeErrorSafe(lastError)}`,
    );
  }

  async generateText(input: BaseLlmRequest): Promise<GenerateTextResult> {
    const executed = await this.executeWithFallback({
      operation: "generateText",
      input,
      run: async (model, abortSignal) => {
        const result = await aiGenerateText({
          model,
          ...buildPromptParams(input),
          temperature: input.temperature,
          maxOutputTokens: input.maxOutputTokens,
          maxRetries: 0,
          abortSignal,
        });
        return { value: result.text, usage: result.usage };
      },
    });

    return {
      text: executed.value,
      model: executed.model,
      fallbackUsed: executed.fallbackUsed,
      latencyMs: executed.latencyMs,
      usage: executed.usage,
    };
  }

  async generateStructured<T>(
    input: BaseLlmRequest & { schema: z.ZodType<T> },
  ): Promise<GenerateStructuredResult<T>> {
    const executed = await this.executeWithFallback({
      operation: "generateStructured",
      input,
      run: async (model, abortSignal) => {
        const result = await aiGenerateText({
          model,
          ...buildPromptParams(input),
          output: Output.object({ schema: input.schema }),
          temperature: input.temperature,
          maxOutputTokens: input.maxOutputTokens,
          maxRetries: 0,
          abortSignal,
        });
        return { value: result.output, usage: result.usage };
      },
    });

    return {
      object: executed.value,
      model: executed.model,
      fallbackUsed: executed.fallbackUsed,
      latencyMs: executed.latencyMs,
      usage: executed.usage,
    };
  }

  streamText(input: BaseLlmRequest): StreamTextGatewayResult {
    const models = this.getModelChain(input.model);
    const timeoutMs = input.timeoutMs ?? this.defaultTimeoutMs;
    const startedAt = Date.now();
    let activeModel = models[0] as string;
    let fallbackUsed = false;

    const runStream = async function* (self: LlmGatewayService): AsyncGenerator<string> {
      let lastError: unknown;

      for (let idx = 0; idx < models.length; idx += 1) {
        const modelId = models[idx] as string;
        activeModel = modelId;
        fallbackUsed = idx > 0;
        let emittedAnyChunk = false;

        try {
          let streamError: unknown;
          const result = aiStreamText({
            model: self.resolveModel(modelId),
            ...buildPromptParams(input),
            temperature: input.temperature,
            maxOutputTokens: input.maxOutputTokens,
            maxRetries: 0,
            abortSignal: composeAbortSignal(timeoutMs, input.abortSignal),
            onError: ({ error }) => {
              streamError = error;
            },
          });

          for await (const chunk of result.textStream) {
            emittedAnyChunk = true;
            yield chunk;
          }

          if (streamError) {
            throw streamError;
          }

          const usage = normalizeUsage(await Promise.resolve(result.usage).catch(() => undefined));
          self.options.logger?.info(
            {
              operation: "streamText",
              model: modelId,
              fallbackUsed,
              latencyMs: Date.now() - startedAt,
              ...usage,
            },
            "LLM streamText completed",
          );
          return;
        } catch (error) {
          lastError = error;
          if (error instanceof AppError) throw error;

          const canRetry =
            !emittedAnyChunk && idx < models.length - 1 && shouldFallback(error, input.abortSignal);
          self.options.logger?.warn(
            {
              operation: "streamText",
              model: modelId,
              willFallback: canRetry,
              reason: describeErrorSafe(error),
            },
            "LLM streamText attempt failed",
          );
          if (!canRetry) break;
        }
      }

      throw new AppError(
        502,
        "LLM_UPSTREAM_FAILED",
        `LLM streamText failed: ${describeErrorSafe(lastError)}`,
      );
    };

    return {
      textStream: runStream(this),
      getMetadata: () => ({
        model: activeModel,
        fallbackUsed,
        latencyMs: Date.now() - startedAt,
      }),
    };
  }

  streamStructured<T>(
    input: BaseLlmRequest & { schema: z.ZodType<T> },
  ): StreamStructuredGatewayResult<T> {
    const models = this.getModelChain(input.model);
    const timeoutMs = input.timeoutMs ?? this.defaultTimeoutMs;
    const startedAt = Date.now();
    let activeModel = models[0] as string;
    let fallbackUsed = false;

    let resolveFinal!: (value: T) => void;
    let rejectFinal!: (reason: unknown) => void;
    const finalOutput = new Promise<T>((resolve, reject) => {
      resolveFinal = resolve;
      rejectFinal = reject;
    });

    const runStream = async function* (self: LlmGatewayService): AsyncGenerator<unknown> {
      let lastError: unknown;

      for (let idx = 0; idx < models.length; idx += 1) {
        const modelId = models[idx] as string;
        activeModel = modelId;
        fallbackUsed = idx > 0;
        let emittedAnyPart = false;

        try {
          let streamError: unknown;
          const result = aiStreamText({
            model: self.resolveModel(modelId),
            ...buildPromptParams(input),
            output: Output.object({ schema: input.schema }),
            temperature: input.temperature,
            maxOutputTokens: input.maxOutputTokens,
            maxRetries: 0,
            abortSignal: composeAbortSignal(timeoutMs, input.abortSignal),
            onError: ({ error }) => {
              streamError = error;
            },
          });

          for await (const part of result.partialOutputStream) {
            emittedAnyPart = true;
            yield part;
          }

          if (streamError) {
            throw streamError;
          }

          const finalVal = await result.output;
          const usage = normalizeUsage(await Promise.resolve(result.usage).catch(() => undefined));
          self.options.logger?.info(
            {
              operation: "streamStructured",
              model: modelId,
              fallbackUsed,
              latencyMs: Date.now() - startedAt,
              ...usage,
            },
            "LLM streamStructured completed",
          );
          resolveFinal(finalVal);
          return;
        } catch (error) {
          lastError = error;
          if (error instanceof AppError) {
            rejectFinal(error);
            throw error;
          }

          const canRetry =
            !emittedAnyPart && idx < models.length - 1 && shouldFallback(error, input.abortSignal);
          self.options.logger?.warn(
            {
              operation: "streamStructured",
              model: modelId,
              willFallback: canRetry,
              reason: describeErrorSafe(error),
            },
            "LLM streamStructured attempt failed",
          );
          if (!canRetry) break;
        }
      }

      const wrapped = new AppError(
        502,
        "LLM_UPSTREAM_FAILED",
        `LLM streamStructured failed: ${describeErrorSafe(lastError)}`,
      );
      rejectFinal(wrapped);
      throw wrapped;
    };

    return {
      partialOutputStream: runStream(this),
      finalOutput,
      getMetadata: () => ({
        model: activeModel,
        fallbackUsed,
        latencyMs: Date.now() - startedAt,
      }),
    };
  }
}

export function createLlmGatewayFromEnv(env: AppEnv, logger?: LlmGatewayLogger): LlmGatewayService {
  return new LlmGatewayService({
    baseURL: env.LLM_BASE_URL,
    apiKey: env.LLM_API_KEY,
    primaryModel: env.LLM_PRIMARY_MODEL,
    fallbackModel: env.LLM_FALLBACK_MODEL,
    timeoutMs: env.LLM_TIMEOUT_MS,
    logger,
  });
}
