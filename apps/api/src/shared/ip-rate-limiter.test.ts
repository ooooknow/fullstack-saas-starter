import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { AppError } from "./errors.js";
import { createIpRateLimitHook } from "./ip-rate-limiter.js";
import { InMemoryQuotaRedis } from "./quota-limiter.js";

describe("createIpRateLimitHook (B4.1 / B4.4)", () => {
  it("allows requests within window and returns 429 with Retry-After when exceeded", async () => {
    const app = Fastify();
    const redis = new InMemoryQuotaRedis();

    app.setErrorHandler((err, _req, reply) => {
      if (err instanceof AppError) {
        return reply.status(err.statusCode).send({ code: err.code, message: err.message });
      }
      return reply.status(500).send({ code: "ERR" });
    });

    app.post(
      "/login",
      {
        preHandler: [createIpRateLimitHook({ redis, scope: "auth", limit: 2, windowSeconds: 60 })],
      },
      async () => ({ ok: true }),
    );

    const r1 = await app.inject({ method: "POST", url: "/login" });
    const r2 = await app.inject({ method: "POST", url: "/login" });
    const r3 = await app.inject({ method: "POST", url: "/login" });

    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);
    expect(r3.statusCode).toBe(429);
    expect(r3.headers["retry-after"]).toBeTruthy();
    expect(r3.json()).toMatchObject({ code: "RATE_LIMITED" });

    await app.close();
  });
});
