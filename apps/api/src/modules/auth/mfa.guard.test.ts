import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it } from "vitest";
import { createRequireRecentMfa } from "./mfa.guard.js";
import type { MfaService } from "./mfa.service.js";

const request = {
  authUser: {
    sub: "usr_admin",
    role: "ADMIN",
    planTier: "PRO",
    jti: "jti",
    type: "access",
    exp: 0,
    sv: 0,
    mfa: true,
  },
} as unknown as FastifyRequest;
const reply = {} as FastifyReply;

function hook(enabled: boolean, recent: boolean) {
  const service = {
    isEnabled: async () => enabled,
    isRecentlyVerified: async () => recent,
  } as unknown as MfaService;
  return createRequireRecentMfa(service) as unknown as (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => Promise<void>;
}

describe("recent MFA guard", () => {
  it("requires MFA setup first", async () => {
    await expect(hook(false, false)(request, reply)).rejects.toMatchObject({
      code: "MFA_SETUP_REQUIRED",
    });
  });

  it("requires a recent verification when MFA is enabled", async () => {
    await expect(hook(true, false)(request, reply)).rejects.toMatchObject({
      code: "MFA_REQUIRED",
      statusCode: 403,
    });
    await expect(hook(true, true)(request, reply)).resolves.toBeUndefined();
  });
});
