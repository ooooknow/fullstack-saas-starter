import { describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { buildPaginatedResult, getPaginationOffset } from "../../shared/pagination.js";
import {
  createRequireQuotaHook,
  InMemoryQuotaRedis,
  QuotaLimiterService,
} from "../../shared/quota-limiter.js";
import { createAuthenticateHook, requireRole } from "./auth.guard.js";
import { JwtTokenService } from "./token.service.js";
import { InMemoryTokenBlacklistStore } from "./token-blacklist.js";

describe("B1.1 & B1.2 Starter Auth, RBAC, Quota Guard, and Pagination", () => {
  it("returns anonymous session probe without throwing 401", async () => {
    const app = await buildApp({ env: loadEnv({ NODE_ENV: "test" }) });
    const anonymous = await app.inject({
      method: "POST",
      url: "/api/v1/auth/session",
      payload: {},
    });
    expect(anonymous.statusCode).toBe(200);
    expect(anonymous.json()).toEqual({ user: null });

    const reg = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "session@starter.local", password: "StrongPassword_2026!" },
    });
    const session = reg.json();

    const authenticated = await app.inject({
      method: "POST",
      url: "/api/v1/auth/session",
      cookies: { app_access_token: session.tokens.accessToken },
    });
    expect(authenticated.statusCode).toBe(200);
    expect(authenticated.json().user.id).toBe(session.user.id);
    await app.close();
  });

  it("handles register, 409 duplicate, 401 invalid password, refresh rotation, logout revocation, and Cookie/Bearer /me", async () => {
    const env = loadEnv({ NODE_ENV: "test" });
    const app = await buildApp({ env });

    const reg = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        email: "Founder@Starter.Local",
        password: "StrongPassword_2026!",
        nickname: "Max",
      },
    });
    expect(reg.statusCode).toBe(201);
    const session = reg.json();
    expect(session.user.email).toBe("founder@starter.local");
    expect(session.user.passwordHash).toBeUndefined();
    expect(reg.cookies.some((c) => c.name === "app_access_token")).toBe(true);

    const dup = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "founder@starter.local", password: "StrongPassword_2026!" },
    });
    expect(dup.statusCode).toBe(409);

    const badPass = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "founder@starter.local", password: "WrongPassword_999!" },
    });
    expect(badPass.statusCode).toBe(401);

    const meCookie = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      cookies: { app_access_token: session.tokens.accessToken },
    });
    expect(meCookie.statusCode).toBe(200);
    expect(meCookie.json().user.id).toBe(session.user.id);

    const refreshed = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      payload: { refreshToken: session.tokens.refreshToken },
    });
    expect(refreshed.statusCode).toBe(200);
    const rotated = refreshed.json();

    const replayOld = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      payload: { refreshToken: session.tokens.refreshToken },
    });
    expect(replayOld.statusCode).toBe(401);

    const logout = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { authorization: `Bearer ${rotated.tokens.accessToken}` },
      payload: { refreshToken: rotated.tokens.refreshToken },
    });
    expect(logout.statusCode).toBe(200);

    const meRevoked = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${rotated.tokens.accessToken}` },
    });
    expect(meRevoked.statusCode).toBe(401);

    await app.close();
  });

  it("enforces requireRole(ADMIN) 403, requireQuota 429 + Retry-After, and bounded pagination", async () => {
    const env = loadEnv({ NODE_ENV: "test" });
    const app = await buildApp({ env });
    const tokenService = new JwtTokenService(env);
    const authenticate = createAuthenticateHook({
      tokenService,
      blacklist: new InMemoryTokenBlacklistStore(),
    });
    const limiter = new QuotaLimiterService(new InMemoryQuotaRedis());

    app.get(
      "/api/v1/admin/ping",
      { preHandler: [authenticate, requireRole("ADMIN")] },
      async () => ({ ok: true }),
    );
    app.post(
      "/api/v1/demo/action",
      {
        preHandler: [
          authenticate,
          createRequireQuotaHook(limiter, { scope: "demo_action", limit: 2, windowSeconds: 60 }),
        ],
      },
      async () => ({ ok: true }),
    );

    const userTokens = await tokenService.issuePair({
      userId: "u_user",
      role: "USER",
      planTier: "FREE",
    });
    const adminTokens = await tokenService.issuePair({
      userId: "u_admin",
      role: "ADMIN",
      planTier: "PRO",
    });

    const forbidden = await app.inject({
      method: "GET",
      url: "/api/v1/admin/ping",
      headers: { authorization: `Bearer ${userTokens.accessToken}` },
    });
    expect(forbidden.statusCode).toBe(403);

    const allowed = await app.inject({
      method: "GET",
      url: "/api/v1/admin/ping",
      headers: { authorization: `Bearer ${adminTokens.accessToken}` },
    });
    expect(allowed.statusCode).toBe(200);

    for (let i = 0; i < 2; i += 1) {
      const okRes = await app.inject({
        method: "POST",
        url: "/api/v1/demo/action",
        headers: { authorization: `Bearer ${userTokens.accessToken}` },
      });
      expect(okRes.statusCode).toBe(200);
    }

    const throttled = await app.inject({
      method: "POST",
      url: "/api/v1/demo/action",
      headers: { authorization: `Bearer ${userTokens.accessToken}` },
    });
    expect(throttled.statusCode).toBe(429);
    expect(Number(throttled.headers["retry-after"])).toBeGreaterThan(0);

    const quotaSnapshot = await app.inject({
      method: "GET",
      url: "/api/v1/quota/me",
      headers: { authorization: `Bearer ${userTokens.accessToken}` },
    });
    expect(quotaSnapshot.statusCode).toBe(200);
    expect(quotaSnapshot.json().planTier).toBe("FREE");

    expect(getPaginationOffset({ page: 3, pageSize: 25 })).toEqual({ limit: 25, offset: 50 });
    expect(
      buildPaginatedResult({ items: [1, 2], total: 5, page: 1, pageSize: 2 }).pagination,
    ).toEqual({
      page: 1,
      pageSize: 2,
      total: 5,
      totalPages: 3,
      hasNext: true,
    });

    await app.close();
  });
});
