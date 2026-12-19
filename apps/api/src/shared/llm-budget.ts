import type { z } from "zod";
import { AppError } from "./errors.js";
import type {
  BaseLlmRequest,
  LlmGatewayService,
  StreamStructuredGatewayResult,
  StreamTextGatewayResult,
} from "./llm-gateway.js";
import type { RedisEvalLike } from "./quota-limiter.js";

/**
 * 全局每日 LLM 预算熔断的 Redis Lua 原子脚本：
 * INCR 与「过期时间对齐到 UTC 次日 0 点」在同一次原子执行内完成。
 */
export const ATOMIC_LLM_BUDGET_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIREAT", KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call("PTTL", KEYS[1])
if ttl < 0 then
  redis.call("PEXPIREAT", KEYS[1], tonumber(ARGV[1]))
  ttl = redis.call("PTTL", KEYS[1])
end
return { current, ttl }
`;

export interface LlmBudgetStatus {
  allowed: boolean;
  used: number;
  limit: number;
  resetInSeconds: number;
}

export interface LlmBudgetGuard {
  readonly dailyLimit: number;
  consume(): Promise<LlmBudgetStatus>;
}

export interface LlmBudgetGuardOptions {
  redis: RedisEvalLike;
  dailyLimit: number;
  keyPrefix?: string;
  now?: () => Date;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function nextUtcMidnightMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
}

export function createLlmBudgetGuard(options: LlmBudgetGuardOptions): LlmBudgetGuard {
  const { redis, dailyLimit } = options;
  const keyPrefix = options.keyPrefix ?? "starter:llm:budget";
  const now = options.now ?? (() => new Date());

  return {
    dailyLimit,
    async consume(): Promise<LlmBudgetStatus> {
      if (dailyLimit <= 0) {
        return { allowed: true, used: 0, limit: dailyLimit, resetInSeconds: 0 };
      }

      const currentTime = now();
      const key = `${keyPrefix}:${toUtcDateKey(currentTime)}`;
      const expireAtMs = nextUtcMidnightMs(currentTime);
      const raw = (await redis.eval(ATOMIC_LLM_BUDGET_LUA, 1, key, expireAtMs)) as [number, number];
      const [used, ttlMs] = raw;

      return {
        allowed: used <= dailyLimit,
        used,
        limit: dailyLimit,
        resetInSeconds: Math.max(0, Math.ceil(ttlMs / 1000)),
      };
    },
  };
}

function budgetExceededError(status: LlmBudgetStatus): AppError {
  return new AppError(
    429,
    "LLM_BUDGET_EXCEEDED",
    `Global daily LLM budget exceeded (limit=${status.limit}). Retry after ${status.resetInSeconds}s.`,
  );
}

async function assertBudget(guard: LlmBudgetGuard): Promise<void> {
  const status = await guard.consume();
  if (!status.allowed) throw budgetExceededError(status);
}

const EMPTY_METADATA = { model: "budget-guard", fallbackUsed: false, latencyMs: 0 } as const;

function wrapStreamText(
  gateway: LlmGatewayService,
  guard: LlmBudgetGuard,
  input: BaseLlmRequest,
): StreamTextGatewayResult {
  let inner: StreamTextGatewayResult | null = null;
  const textStream = (async function* () {
    await assertBudget(guard);
    inner = gateway.streamText(input);
    for await (const chunk of inner.textStream) {
      yield chunk;
    }
  })();

  return {
    textStream,
    getMetadata: () => inner?.getMetadata() ?? { ...EMPTY_METADATA },
  };
}

function wrapStreamStructured<T>(
  gateway: LlmGatewayService,
  guard: LlmBudgetGuard,
  input: BaseLlmRequest & { schema: z.ZodType<T> },
): StreamStructuredGatewayResult<T> {
  let inner: StreamStructuredGatewayResult<T> | null = null;
  let started: Promise<StreamStructuredGatewayResult<T>> | null = null;

  const start = (): Promise<StreamStructuredGatewayResult<T>> => {
    started ??= (async () => {
      await assertBudget(guard);
      const active = gateway.streamStructured(input);
      inner = active;
      return active;
    })();
    return started;
  };

  const partialOutputStream = (async function* () {
    const active = await start();
    for await (const part of active.partialOutputStream) {
      yield part;
    }
  })();

  const finalOutput = start().then((active) => active.finalOutput);
  finalOutput.catch(() => undefined);

  return {
    partialOutputStream,
    finalOutput,
    getMetadata: () => inner?.getMetadata() ?? { ...EMPTY_METADATA },
  };
}

export function withLlmBudget(
  gateway: LlmGatewayService,
  guard: LlmBudgetGuard,
): LlmGatewayService {
  const overrides: Record<string, unknown> = {
    generateText: async (input: BaseLlmRequest) => {
      await assertBudget(guard);
      return gateway.generateText(input);
    },
    generateStructured: async <T>(input: BaseLlmRequest & { schema: z.ZodType<T> }) => {
      await assertBudget(guard);
      return gateway.generateStructured(input);
    },
    streamText: (input: BaseLlmRequest) => wrapStreamText(gateway, guard, input),
    streamStructured: <T>(input: BaseLlmRequest & { schema: z.ZodType<T> }) =>
      wrapStreamStructured(gateway, guard, input),
  };

  return new Proxy(gateway, {
    get(target, property, receiver) {
      if (typeof property === "string" && Object.hasOwn(overrides, property)) {
        return overrides[property];
      }
      return Reflect.get(target, property, receiver);
    },
  });
}

export class InMemoryLlmBudgetRedis implements RedisEvalLike {
  private readonly store = new Map<string, { count: number; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async eval(
    _script: string,
    _numkeys: number,
    ...args: (string | number)[]
  ): Promise<[number, number]> {
    const key = String(args[0]);
    const expireAt = Number(args[1]);
    const now = this.now();
    const existing = this.store.get(key);

    if (!existing || existing.expiresAt <= now) {
      this.store.set(key, { count: 1, expiresAt: expireAt });
      return [1, Math.max(0, expireAt - now)];
    }

    existing.count += 1;
    return [existing.count, Math.max(0, existing.expiresAt - now)];
  }
}
