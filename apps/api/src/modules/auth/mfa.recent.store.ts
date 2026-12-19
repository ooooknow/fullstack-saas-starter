export interface MfaRecentStore {
  mark(userId: string, ttlSeconds: number): Promise<void>;
  isRecent(userId: string): Promise<boolean>;
  clear(userId: string): Promise<void>;
}

interface RecentRedisLike {
  set(key: string, value: string, mode: "EX", duration: number): Promise<unknown>;
  exists(key: string): Promise<number>;
  del(key: string): Promise<unknown>;
}

export class RedisMfaRecentStore implements MfaRecentStore {
  constructor(
    private readonly redis: RecentRedisLike,
    private readonly keyPrefix = "tutoro:auth:mfa-recent",
  ) {}

  async mark(userId: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(
      `${this.keyPrefix}:${userId}`,
      "1",
      "EX",
      Math.max(1, Math.ceil(ttlSeconds)),
    );
  }

  async isRecent(userId: string): Promise<boolean> {
    return (await this.redis.exists(`${this.keyPrefix}:${userId}`)) > 0;
  }

  async clear(userId: string): Promise<void> {
    await this.redis.del(`${this.keyPrefix}:${userId}`);
  }
}

export class InMemoryMfaRecentStore implements MfaRecentStore {
  private readonly entries = new Map<string, number>();

  async mark(userId: string, ttlSeconds: number): Promise<void> {
    this.entries.set(userId, Date.now() + Math.max(1, ttlSeconds) * 1000);
  }

  async isRecent(userId: string): Promise<boolean> {
    const expiresAt = this.entries.get(userId);
    if (!expiresAt) return false;
    if (Date.now() > expiresAt) {
      this.entries.delete(userId);
      return false;
    }
    return true;
  }

  async clear(userId: string): Promise<void> {
    this.entries.delete(userId);
  }
}
