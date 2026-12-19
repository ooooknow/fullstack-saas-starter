export interface SessionVersionStore {
  get(userId: string): Promise<number>;
  bump(userId: string): Promise<number>;
}

interface VersionRedisLike {
  get(key: string): Promise<string | null>;
  incr(key: string): Promise<number>;
}

export class RedisSessionVersionStore implements SessionVersionStore {
  constructor(
    private readonly redis: VersionRedisLike,
    private readonly keyPrefix = "tutoro:auth:session-version",
  ) {}

  async get(userId: string): Promise<number> {
    const raw = await this.redis.get(`${this.keyPrefix}:${userId}`);
    const version = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(version) ? version : 0;
  }

  async bump(userId: string): Promise<number> {
    return this.redis.incr(`${this.keyPrefix}:${userId}`);
  }
}

export class InMemorySessionVersionStore implements SessionVersionStore {
  private readonly versions = new Map<string, number>();

  async get(userId: string): Promise<number> {
    return this.versions.get(userId) ?? 0;
  }

  async bump(userId: string): Promise<number> {
    const next = (this.versions.get(userId) ?? 0) + 1;
    this.versions.set(userId, next);
    return next;
  }
}
