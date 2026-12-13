import type { Redis } from "ioredis";

export interface TokenBlacklistStore {
  revoke(jti: string, ttlSeconds: number): Promise<void>;
  isRevoked(jti: string): Promise<boolean>;
  /** 原子一次性消费 jti（Refresh Token 轮换防并发重放）：返回 true 表示首次成功占坑 */
  claimOnce(jti: string, ttlSeconds: number): Promise<boolean>;
}

export interface RedisKeyValueLike {
  set(key: string, value: string, mode: "EX", duration: number): Promise<unknown>;
  set(key: string, value: string, mode: "EX", duration: number, flag: "NX"): Promise<unknown>;
  exists(key: string): Promise<number>;
}

export class RedisTokenBlacklistStore implements TokenBlacklistStore {
  constructor(
    private readonly redis: Redis | RedisKeyValueLike,
    private readonly keyPrefix = "starter:auth:revoked",
  ) {}

  async revoke(jti: string, ttlSeconds: number): Promise<void> {
    const safeTtl = Math.max(1, Math.ceil(ttlSeconds));
    await this.redis.set(`${this.keyPrefix}:${jti}`, "1", "EX", safeTtl);
  }

  async isRevoked(jti: string): Promise<boolean> {
    const count = await this.redis.exists(`${this.keyPrefix}:${jti}`);
    return count > 0;
  }

  async claimOnce(jti: string, ttlSeconds: number): Promise<boolean> {
    const safeTtl = Math.max(1, Math.ceil(ttlSeconds));
    const result = await this.redis.set(`${this.keyPrefix}:${jti}`, "1", "EX", safeTtl, "NX");
    return result === "OK";
  }
}

export class InMemoryTokenBlacklistStore implements TokenBlacklistStore {
  private readonly entries = new Map<string, number>();

  async revoke(jti: string, ttlSeconds: number): Promise<void> {
    this.entries.set(jti, Date.now() + Math.max(1, ttlSeconds) * 1000);
  }

  async isRevoked(jti: string): Promise<boolean> {
    const expiresAt = this.entries.get(jti);
    if (!expiresAt) return false;
    if (Date.now() > expiresAt) {
      this.entries.delete(jti);
      return false;
    }
    return true;
  }

  async claimOnce(jti: string, ttlSeconds: number): Promise<boolean> {
    if (await this.isRevoked(jti)) return false;
    this.entries.set(jti, Date.now() + Math.max(1, ttlSeconds) * 1000);
    return true;
  }
}
