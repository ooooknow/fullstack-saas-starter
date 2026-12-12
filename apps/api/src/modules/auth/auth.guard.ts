import type { UserRole } from "@starter/contract";
import type { FastifyRequest, preHandlerHookHandler } from "fastify";
import { AppError } from "../../shared/errors.js";
import type { JwtTokenService, TokenClaims } from "./token.service.js";
import type { TokenBlacklistStore } from "./token-blacklist.js";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: TokenClaims;
  }
}

export interface AuthCookieNames {
  accessCookieName: string;
  refreshCookieName: string;
}

export const DEFAULT_AUTH_COOKIES: AuthCookieNames = {
  accessCookieName: "starter_access_token",
  refreshCookieName: "starter_refresh_token",
};

export function extractAccessToken(
  request: FastifyRequest,
  accessCookieName = DEFAULT_AUTH_COOKIES.accessCookieName,
): string | null {
  const authHeader = request.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  const cookieToken = request.cookies?.[accessCookieName];
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }

  return null;
}

export function createAuthenticateHook(deps: {
  tokenService: JwtTokenService;
  blacklist: TokenBlacklistStore;
  accessCookieName?: string;
}): preHandlerHookHandler {
  const cookieName = deps.accessCookieName ?? DEFAULT_AUTH_COOKIES.accessCookieName;

  return async (request) => {
    const token = extractAccessToken(request, cookieName);
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const claims = await deps.tokenService.verifyAccess(token);
    if (await deps.blacklist.isRevoked(claims.jti)) {
      throw new AppError(401, "TOKEN_REVOKED", "Access token has been revoked");
    }

    request.authUser = claims;
  };
}

export function requireRole(...allowedRoles: UserRole[]): preHandlerHookHandler {
  return async (request) => {
    if (!request.authUser) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    if (!allowedRoles.includes(request.authUser.role)) {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    }
  };
}
