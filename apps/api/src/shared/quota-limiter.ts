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
}

export interface QuotaCheckResult {
  allowed: boolean;
  used: number;
  remaining: number;
  resetInSeconds: number;
}

export class QuotaLimiterService {
  constructor(
    private readonly redis: RedisEvalLike,
    private readonly prefix = "starter:quota",
  ) {}

  async consume(params: {
    userId: string;
    planTier: "FREE" | "PRO";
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
}
