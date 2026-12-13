import type { preHandlerHookHandler } from "fastify";
import { AppError } from "./errors.js";
import type { RedisEvalLike } from "./quota-limiter.js";

/**
 * Redis Lua 原子 IP 窗口限流脚本（INCR 与 EXPIRE 合并为单条命令，杜绝进程崩溃导致的永久锁死）。
 *
 * KEYS[1]: 限流键（如 `starter:iprl:auth:127.0.0.1`）
 * ARGV[1]: 窗口内允许的最大请求数 limit
 * ARGV[2]: 窗口过期秒数 windowSeconds
 * 返回: [allowed (1|0), currentCount, remainingTtl]
 */
export const ATOMIC_IP_RATE_LIMIT_LUA = `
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

/**
 * 声明式 IP 限流前置守卫（公开接口防爆破）：
 * 超限时写入标准 `Retry-After` 响应头并抛出 429 `RATE_LIMITED`。
 */
export function createIpRateLimitHook(params: {
  redis: RedisEvalLike;
  scope: string;
  limit: number;
  windowSeconds: number;
}): preHandlerHookHandler {
  const { redis, scope, limit, windowSeconds } = params;
  const keyPrefix = `starter:iprl:${scope}`;

  return async (request, reply) => {
    const key = `${keyPrefix}:${request.ip}`;
    const raw = (await redis.eval(ATOMIC_IP_RATE_LIMIT_LUA, 1, key, limit, windowSeconds)) as [
      number,
      number,
      number,
    ];

    const [allowed, _current, ttl] = raw;
    if (allowed !== 1) {
      reply.header("Retry-After", String(Math.max(1, ttl)));
      throw new AppError(
        429,
        "RATE_LIMITED",
        `Too many requests from this IP for ${scope}. Please retry later.`,
      );
    }
  };
}
