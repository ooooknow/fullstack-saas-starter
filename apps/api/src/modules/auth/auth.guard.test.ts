import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it } from "vitest";
import { createAuthenticateHook } from "./auth.guard.js";
import type { SessionVersionStore } from "./session-version.store.js";
import type { JwtTokenService, TokenClaims } from "./token.service.js";
import type { TokenBlacklistStore } from "./token-blacklist.js";

function makeRequest(token = "token"): FastifyRequest {
  return {
    headers: { authorization: `Bearer ${token}` },
    cookies: {},
  } as unknown as FastifyRequest;
}

const reply = {} as FastifyReply;

const claims = (sv: number): TokenClaims => ({
  sub: "usr_1",
  role: "USER",
  planTier: "FREE",
  jti: "jti_1",
  type: "access",
  exp: Math.floor(Date.now() / 1000) + 300,
  sv,
  mfa: true,
});

function makeHook(sv: number, currentVersion: number) {
  const tokenService = {
    verifyAccess: async () => claims(sv),
  } as unknown as JwtTokenService;
  const blacklist = {
    isRevoked: async () => false,
  } as unknown as TokenBlacklistStore;
  const sessionVersion = {
    get: async () => currentVersion,
    bump: async () => currentVersion + 1,
  } satisfies SessionVersionStore;
  return createAuthenticateHook({ tokenService, blacklist, sessionVersion }) as unknown as (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => Promise<void>;
}

describe("access token session version", () => {
  it("rejects an access token issued before a password reset", async () => {
    const hook = makeHook(0, 1);
    await expect(hook(makeRequest(), reply)).rejects.toMatchObject({
      statusCode: 401,
      code: "SESSION_REVOKED",
    });
  });

  it("accepts a token whose session version matches current", async () => {
    const hook = makeHook(1, 1);
    const request = makeRequest();
    await expect(hook(request, reply)).resolves.toBeUndefined();
    expect(request.authUser?.sv).toBe(1);
  });
});
