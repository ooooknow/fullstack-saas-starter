import type { PlanTier, QuotaBucketStatus, QuotaSnapshotResponse } from "@starter/contract";
import type { preHandlerHookHandler } from "fastify";
import { AppError } from "./errors.js";

/**
 * Redis Lua 原子配额限流器（杜绝 INCR + EXPIRE 非原子竞态漏洞）。
 */
export const ATOMIC_QUOTA_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))
end
local ttl = redis.call("TTL", KEYS[1])
if ttl < 0 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))
  ttl = tonumber(ARGV[2])
end
local allowed = 0
if current <= tonumber(ARGV[1]) then
  allowed = 1
end
return { allowed, current, ttl }
`;

export interface RedisEvalLike {
  eval(script: string, numkeys: number, ...args: (string | number)[]): Promise<unknown>;
  get?(key: string): Promise<string | null>;
  ttl?(key: string): Promise<number>;
}

export interface QuotaCheckResult {
  allowed: boolean;
  used: number;
  remaining: number;
  resetInSeconds: number;
}

export interface QuotaPolicy {
  scope: string;
  limit: number;
  windowSeconds: number;
}

export class QuotaLimiterService {
  constructor(
    private readonly redis: RedisEvalLike,
    private readonly prefix = "starter:quota",
  ) {}

  async consume(params: {
    userId: string;
    planTier: PlanTier;
    scope: string;
    limit: number;
    windowSeconds: number;
  }): Promise<QuotaCheckResult> {
    if (params.planTier === "PRO") {
      return {
        allowed: true,
        used: 0,
        remaining: Number.MAX_SAFE_INTEGER,
        resetInSeconds: 0,
      };
    }

    const key = `${this.prefix}:${params.scope}:${params.userId}`;
    const raw = (await this.redis.eval(
      ATOMIC_QUOTA_LUA,
      1,
      key,
      params.limit,
      params.windowSeconds,
    )) as [number, number, number];

    const [allowedFlag, currentCount, ttl] = raw;
    return {
      allowed: allowedFlag === 1,
      used: currentCount,
      remaining: Math.max(0, params.limit - currentCount),
      resetInSeconds: Math.max(0, ttl),
    };
  }

  async getSnapshot(params: {
    userId: string;
    planTier: PlanTier;
    policies: readonly QuotaPolicy[];
  }): Promise<QuotaSnapshotResponse> {
    const quotas: QuotaBucketStatus[] = await Promise.all(
      params.policies.map(async (policy) => {
        if (params.planTier === "PRO") {
          return {
            scope: policy.scope,
            limit: null,
            used: 0,
            remaining: null,
            resetInSeconds: 0,
          };
        }

        const key = `${this.prefix}:${policy.scope}:${params.userId}`;
        const [rawUsed, rawTtl] = await Promise.all([
          this.redis.get ? this.redis.get(key) : Promise.resolve(null),
          this.redis.ttl ? this.redis.ttl(key) : Promise.resolve(-2),
        ]);
        const used = rawUsed ? Math.max(0, Number.parseInt(rawUsed, 10) || 0) : 0;

        return {
          scope: policy.scope,
          limit: policy.limit,
          used,
          remaining: Math.max(0, policy.limit - used),
          resetInSeconds: Math.max(rawTtl, 0),
        };
      }),
    );

    return {
      planTier: params.planTier,
      quotas,
    };
  }
}

export function createRequireQuotaHook(
  limiter: QuotaLimiterService,
  policy: QuotaPolicy,
): preHandlerHookHandler {
  return async (request, reply) => {
    if (!request.authUser) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const result = await limiter.consume({
      userId: request.authUser.sub,
      planTier: request.authUser.planTier,
      scope: policy.scope,
      limit: policy.limit,
      windowSeconds: policy.windowSeconds,
    });

    if (!result.allowed) {
      reply.header("Retry-After", String(Math.max(1, result.resetInSeconds)));
      throw new AppError(
        429,
        "QUOTA_EXCEEDED",
        `Quota exceeded for ${policy.scope}. Upgrade to PRO for unlimited access.`,
      );
    }
  };
}

export class InMemoryQuotaRedis implements RedisEvalLike {
  private readonly store = new Map<string, { count: number; expiresAt: number }>();

  async eval(
    _script: string,
    _numkeys: number,
    ...args: (string | number)[]
  ): Promise<[number, number, number]> {
    const key = String(args[0]);
    const limit = Number(args[1]);
    const windowSeconds = Number(args[2]);
    const now = Date.now();

    const existing = this.store.get(key);
    if (!existing || existing.expiresAt <= now) {
      this.store.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
      return [1 <= limit ? 1 : 0, 1, windowSeconds];
    }

    existing.count += 1;
    const ttl = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000));
    return [existing.count <= limit ? 1 : 0, existing.count, ttl];
  }

  async get(key: string): Promise<string | null> {
    const existing = this.store.get(key);
    if (!existing || existing.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return String(existing.count);
  }

  async ttl(key: string): Promise<number> {
    const existing = this.store.get(key);
    if (!existing || existing.expiresAt <= Date.now()) {
      this.store.delete(key);
      return -2;
    }
    return Math.max(1, Math.ceil((existing.expiresAt - Date.now()) / 1000));
  }
}
