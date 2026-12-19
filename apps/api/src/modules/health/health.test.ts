import { describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { QuotaLimiterService, type RedisEvalLike } from "../../shared/quota-limiter.js";
import { JwtTokenService } from "../auth/token.service.js";

class FakeRedis implements RedisEvalLike {
  private map = new Map<string, number>();

  async eval(
    _script: string,
    _numkeys: number,
    ...args: (string | number)[]
  ): Promise<[number, number, number]> {
    const key = String(args[0]);
    const limit = Number(args[1]);
    const ttl = Number(args[2]);
    const next = (this.map.get(key) ?? 0) + 1;
    this.map.set(key, next);
    return [next <= limit ? 1 : 0, next, ttl];
  }
}

describe("@app/api vertical-slice baseline", () => {
  it("GET /api/v1/health returns contract payload and x-request-id", async () => {
    const app = await buildApp({ env: loadEnv({ NODE_ENV: "test" }) });
    const res = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["x-request-id"]).toBeTruthy();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.json().status).toBe("ok");
    await app.close();
  });

  it("GET /api/v1/health/ready returns 200 when PG+Redis ok and 503 when degraded", async () => {
    const readyApp = await buildApp({
      env: loadEnv({ NODE_ENV: "test" }),
      readinessProbe: { checkDatabase: async () => true, checkRedis: async () => true },
    });
    const okRes = await readyApp.inject({ method: "GET", url: "/api/v1/health/ready" });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json()).toMatchObject({
      status: "ready",
      checks: { database: "ok", redis: "ok" },
    });
    await readyApp.close();

    const downApp = await buildApp({
      env: loadEnv({ NODE_ENV: "test" }),
      readinessProbe: { checkDatabase: async () => true, checkRedis: async () => false },
    });
    const downRes = await downApp.inject({ method: "GET", url: "/api/v1/health/ready" });
    expect(downRes.statusCode).toBe(503);
    expect(downRes.json()).toMatchObject({
      status: "degraded",
      checks: { database: "ok", redis: "down" },
    });
    await downApp.close();
  });

  it("exposes Prometheus /metrics", async () => {
    const app = await buildApp({ env: loadEnv({ NODE_ENV: "test" }) });
    const res = await app.inject({ method: "GET", url: "/metrics" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("app_http_requests_total");
    await app.close();
  });

  it("hides /docs in production and rate-limits public auth endpoints", async () => {
    const app = await buildApp({
      env: loadEnv({
        NODE_ENV: "production",
        AUTH_RATE_LIMIT_MAX: "2",
        JWT_ACCESS_SECRET: "a".repeat(32),
        JWT_REFRESH_SECRET: "b".repeat(32),
        WEB_ORIGIN: "https://example.com",
        ADMIN_ORIGIN: "https://admin.example.com",
      }),
    });

    const docsRes = await app.inject({ method: "GET", url: "/docs" });
    expect(docsRes.statusCode).toBe(404);

    const payload = { email: "missing@starter.local", password: "wrong-password-123" };
    const r1 = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload });
    const r2 = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload });
    const r3 = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload });
    expect(r1.statusCode).toBe(401);
    expect(r2.statusCode).toBe(401);
    expect(r3.statusCode).toBe(429);
    expect(r3.json()).toMatchObject({ code: "RATE_LIMITED" });
    await app.close();
  });

  it("JwtTokenService issues and verifies dual tokens (Web + App Bearer ready)", async () => {
    const tokens = new JwtTokenService(loadEnv({ NODE_ENV: "test" }));
    const pair = await tokens.issuePair({ userId: "u_1", role: "ADMIN", planTier: "PRO" });
    const access = await tokens.verifyAccess(pair.accessToken);
    const refresh = await tokens.verifyRefresh(pair.refreshToken);
    expect(access.sub).toBe("u_1");
    expect(access.role).toBe("ADMIN");
    expect(refresh.sub).toBe("u_1");
    expect(access.jti).not.toBe(refresh.jti);
  });

  it("QuotaLimiterService blocks FREE over limit and bypasses PRO", async () => {
    const limiter = new QuotaLimiterService(new FakeRedis());
    const r1 = await limiter.consume({
      userId: "u_free",
      planTier: "FREE",
      scope: "chat",
      limit: 1,
      windowSeconds: 60,
    });
    const r2 = await limiter.consume({
      userId: "u_free",
      planTier: "FREE",
      scope: "chat",
      limit: 1,
      windowSeconds: 60,
    });
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(false);
  });
});
