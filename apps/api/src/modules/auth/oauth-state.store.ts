import { nanoid } from "nanoid";

export interface OAuthStateStore {
  create(payload: string, ttlSeconds: number): Promise<string>;
  /** 单次消费；重放返回 null */
  consume(state: string): Promise<string | null>;
}

interface StateRedisLike {
  set(key: string, value: string, mode: "EX", duration: number, flag: "NX"): Promise<unknown>;
  eval(script: string, numkeys: number, ...args: (string | number)[]): Promise<unknown>;
}

const CONSUME_LUA = `
local current = redis.call("GET", KEYS[1])
if current then
  redis.call("DEL", KEYS[1])
end
return current
`;

export class RedisOAuthStateStore implements OAuthStateStore {
  constructor(
    private readonly redis: StateRedisLike,
    private readonly keyPrefix = "tutoro:auth:oauth-state",
  ) {}

  async create(payload: string, ttlSeconds: number): Promise<string> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const state = nanoid(32);
      const res = await this.redis.set(
        `${this.keyPrefix}:${state}`,
        payload,
        "EX",
        Math.max(60, Math.ceil(ttlSeconds)),
        "NX",
      );
      if (res === "OK") return state;
    }
    throw new Error("Failed to allocate OAuth state");
  }

  async consume(state: string): Promise<string | null> {
    const value = await this.redis.eval(CONSUME_LUA, 1, `${this.keyPrefix}:${state}`);
    return typeof value === "string" ? value : null;
  }
}

export class InMemoryOAuthStateStore implements OAuthStateStore {
  private readonly entries = new Map<string, { payload: string; expiresAt: number }>();

  async create(payload: string, ttlSeconds: number): Promise<string> {
    const state = nanoid(32);
    this.entries.set(state, {
      payload,
      expiresAt: Date.now() + Math.max(60, ttlSeconds) * 1000,
    });
    return state;
  }

  async consume(state: string): Promise<string | null> {
    const entry = this.entries.get(state);
    if (!entry) return null;
    this.entries.delete(state);
    return Date.now() <= entry.expiresAt ? entry.payload : null;
  }
}
