import { describe, expect, it } from "vitest";
import { createLlmBudgetGuard, InMemoryLlmBudgetRedis } from "./llm-budget.js";

describe("LlmBudgetGuard (B4.4)", () => {
  it("allows calls within dailyLimit and trips once exceeded", async () => {
    const fixedNow = () => new Date("2026-12-13T10:00:00.000Z");
    const redis = new InMemoryLlmBudgetRedis(() => fixedNow().getTime());
    const guard = createLlmBudgetGuard({ redis, dailyLimit: 2, now: fixedNow });

    const r1 = await guard.consume();
    const r2 = await guard.consume();
    const r3 = await guard.consume();

    expect(r1).toMatchObject({ allowed: true, used: 1, limit: 2 });
    expect(r2).toMatchObject({ allowed: true, used: 2, limit: 2 });
    expect(r3).toMatchObject({ allowed: false, used: 3, limit: 2 });
  });

  it("always allows when dailyLimit is 0 (disabled)", async () => {
    const redis = new InMemoryLlmBudgetRedis();
    const guard = createLlmBudgetGuard({ redis, dailyLimit: 0 });
    expect(await guard.consume()).toMatchObject({ allowed: true, used: 0, limit: 0 });
  });
});
