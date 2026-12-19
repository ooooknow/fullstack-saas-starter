import type { Redis } from "ioredis";

export interface TokenBlacklistStore {
  revoke(jti: string, ttlSeconds: number): Promise<void>;
  isRevoked(jti: string): Promise<boolean>;
  /**
   * 原子一次性消费（用于 Refresh Token 轮换防并发重放）：
   * 返回 true 表示首次成功占坑并标记吊销；返回 false 表示已被并发或历史使用。
   */
  claimOnce(jti: string, ttlSeconds: number): Promise<boolean>;
}

export interface RedisKeyValueLike {
  set(key: string, value: string, mode: "EX", duration: number, flag?: "NX"): Promise<unknown>;
  exists(key: string): Promise<number>;
}

/**
 * Redis 驱动的 JWT jti 吊销黑名单（TTL 自动过期，零长期内存膨胀）。
 */
export class RedisTokenBlacklistStore implements TokenBlacklistStore {
  constructor(
    private readonly redis: Redis | RedisKeyValueLike,
    private readonly keyPrefix = "tutoro:auth:revoked",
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
    const res = await this.redis.set(`${this.keyPrefix}:${jti}`, "1", "EX", safeTtl, "NX");
    return res === "OK";
  }
}

/**
 * 内存黑名单实现（供 Vitest 单测与离线本地降级使用）。
 */
export class InMemoryTokenBlacklistStore implements TokenBlacklistStore {
  private readonly entries = new Map<string, number>();

  async revoke(jti: string, ttlSeconds: number): Promise<void> {
    const expiresAt = Date.now() + Math.max(1, ttlSeconds) * 1000;
    this.entries.set(jti, expiresAt);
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
    const existing = this.entries.get(jti);
    if (existing && Date.now() <= existing) {
      return false;
    }
    this.entries.set(jti, Date.now() + Math.max(1, ttlSeconds) * 1000);
    return true;
  }
}
