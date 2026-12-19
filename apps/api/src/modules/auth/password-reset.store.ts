import { createHash } from "node:crypto";
import { nanoid } from "nanoid";

export interface PasswordResetStore {
  create(userId: string, ttlSeconds: number): Promise<{ token: string; ttlSeconds: number }>;
  /** 单次消费：返回 userId 后立即删除，二次使用返回 null */
  consume(token: string): Promise<string | null>;
  /** 账号级冷却：窗口内重复请求返回 false（仍对调用方保持统一 202） */
  acquireCooldown(userId: string, seconds: number): Promise<boolean>;
}

interface ResetRedisLike {
  set(key: string, value: string, mode: "EX", duration: number, flag?: "NX"): Promise<unknown>;
  eval(script: string, numkeys: number, ...args: (string | number)[]): Promise<unknown>;
}

const CONSUME_LUA = `
local current = redis.call("GET", KEYS[1])
if current then
  redis.call("DEL", KEYS[1])
end
return current
`;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export class RedisPasswordResetStore implements PasswordResetStore {
  constructor(
    private readonly redis: ResetRedisLike,
    private readonly keyPrefix = "tutoro:auth:password-reset",
  ) {}

  async create(userId: string, ttlSeconds: number) {
    const token = nanoid(32);
    const safeTtl = Math.max(60, Math.ceil(ttlSeconds));
    await this.redis.set(`${this.keyPrefix}:${hashToken(token)}`, userId, "EX", safeTtl);
    return { token, ttlSeconds: safeTtl };
  }

  async consume(token: string): Promise<string | null> {
    const value = await this.redis.eval(CONSUME_LUA, 1, `${this.keyPrefix}:${hashToken(token)}`);
    return typeof value === "string" ? value : null;
  }

  async acquireCooldown(userId: string, seconds: number): Promise<boolean> {
    const res = await this.redis.set(
      `${this.keyPrefix}:cooldown:${userId}`,
      "1",
      "EX",
      Math.max(1, Math.ceil(seconds)),
      "NX",
    );
    return res === "OK";
  }
}

export class InMemoryPasswordResetStore implements PasswordResetStore {
  private readonly entries = new Map<string, { userId: string; expiresAt: number }>();
  private readonly cooldowns = new Map<string, number>();

  async create(userId: string, ttlSeconds: number) {
    const token = nanoid(32);
    const safeTtl = Math.max(60, Math.ceil(ttlSeconds));
    this.entries.set(hashToken(token), { userId, expiresAt: Date.now() + safeTtl * 1000 });
    return { token, ttlSeconds: safeTtl };
  }

  async consume(token: string): Promise<string | null> {
    const key = hashToken(token);
    const entry = this.entries.get(key);
    if (!entry) return null;
    this.entries.delete(key);
    return Date.now() <= entry.expiresAt ? entry.userId : null;
  }

  async acquireCooldown(userId: string, seconds: number): Promise<boolean> {
    const existing = this.cooldowns.get(userId);
    const now = Date.now();
    if (existing && existing > now) return false;
    this.cooldowns.set(userId, now + Math.max(1, seconds) * 1000);
    return true;
  }
}
