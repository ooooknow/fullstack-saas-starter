import { describe, expect, it } from "vitest";
import { InMemoryPasswordResetStore } from "./password-reset.store.js";
import { InMemorySessionVersionStore } from "./session-version.store.js";

describe("password reset store", () => {
  it("consumes a reset token exactly once", async () => {
    const store = new InMemoryPasswordResetStore();
    const { token } = await store.create("usr_1", 1800);
    expect(await store.consume(token)).toBe("usr_1");
    expect(await store.consume(token)).toBeNull();
  });

  it("rejects unknown tokens", async () => {
    const store = new InMemoryPasswordResetStore();
    expect(await store.consume("not-a-real-token")).toBeNull();
  });

  it("throttles repeated reset requests per account", async () => {
    const store = new InMemoryPasswordResetStore();
    expect(await store.acquireCooldown("usr_1", 60)).toBe(true);
    expect(await store.acquireCooldown("usr_1", 60)).toBe(false);
    expect(await store.acquireCooldown("usr_2", 60)).toBe(true);
  });
});

describe("session version store", () => {
  it("bumps monotonically to revoke previously issued refresh tokens", async () => {
    const store = new InMemorySessionVersionStore();
    expect(await store.get("usr_1")).toBe(0);
    expect(await store.bump("usr_1")).toBe(1);
    expect(await store.get("usr_1")).toBe(1);
  });
});
