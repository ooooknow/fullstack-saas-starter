import {
  AuthSessionSchema,
  LoginInputSchema,
  LogoutInputSchema,
  MeResponseSchema,
  OkResponseSchema,
  RefreshTokenInputSchema,
  RegisterInputSchema,
} from "@starter/contract";
import type { FastifyInstance, FastifyReply, preHandlerHookHandler } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import { type AuthCookieNames, DEFAULT_AUTH_COOKIES } from "./auth.guard.js";
import type { AuthService } from "./auth.service.js";

function setAuthCookies(
  reply: FastifyReply,
  tokens: { accessToken: string; refreshToken: string },
  env: AppEnv,
  cookieNames: AuthCookieNames,
) {
  const isProd = env.NODE_ENV === "production";
  reply.setCookie(cookieNames.accessCookieName, tokens.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: env.JWT_ACCESS_TTL_SECONDS,
  });
  reply.setCookie(cookieNames.refreshCookieName, tokens.refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/api/v1/auth",
    maxAge: env.JWT_REFRESH_TTL_SECONDS,
  });
}

function clearAuthCookies(reply: FastifyReply, cookieNames: AuthCookieNames) {
  reply.clearCookie(cookieNames.accessCookieName, { path: "/" });
  reply.clearCookie(cookieNames.refreshCookieName, { path: "/api/v1/auth" });
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    authenticate: preHandlerHookHandler;
    env: AppEnv;
    cookieNames?: AuthCookieNames;
  },
) {
  const cookieNames = deps.cookieNames ?? DEFAULT_AUTH_COOKIES;
  const typed = app.withTypeProvider<ZodTypeProvider>();

  const authRateLimitConfig = {
    rateLimit: {
      max: deps.env.AUTH_RATE_LIMIT_MAX,
      timeWindow: "1 minute",
    },
  };

  typed.post(
    "/api/v1/auth/register",
    {
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "Register account with dual-token session (Cookie + Bearer)",
        body: RegisterInputSchema,
        response: { 201: AuthSessionSchema },
      },
    },
    async (request, reply) => {
      const session = await deps.authService.register(request.body);
      setAuthCookies(reply, session, deps.env, cookieNames);
      return reply.status(201).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/login",
    {
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "Login with email and password",
        body: LoginInputSchema,
        response: { 200: AuthSessionSchema },
      },
    },
    async (request, reply) => {
      const session = await deps.authService.login(request.body);
      setAuthCookies(reply, session, deps.env, cookieNames);
      return reply.status(200).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/refresh",
    {
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "Rotate refresh token and revoke previous jti",
        body: RefreshTokenInputSchema.optional(),
        response: { 200: AuthSessionSchema },
      },
    },
    async (request, reply) => {
      const refreshToken =
        request.body?.refreshToken ?? request.cookies?.[cookieNames.refreshCookieName];
      if (!refreshToken) {
        throw new AppError(401, "MISSING_REFRESH_TOKEN", "Refresh token is required");
      }

      const session = await deps.authService.refresh(refreshToken);
      setAuthCookies(reply, session, deps.env, cookieNames);
      return reply.status(200).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/logout",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "Logout and revoke current access & refresh tokens",
        body: LogoutInputSchema.optional(),
        response: { 200: OkResponseSchema },
      },
    },
    async (request, reply) => {
      const refreshToken =
        request.body?.refreshToken ?? request.cookies?.[cookieNames.refreshCookieName];
      await deps.authService.logout({
        accessClaims: request.authUser,
        refreshToken,
      });
      clearAuthCookies(reply, cookieNames);
      return reply.status(200).send({ ok: true as const });
    },
  );

  typed.get(
    "/api/v1/auth/me",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "Get current authenticated user profile",
        response: { 200: MeResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required");
      }
      const user = await deps.authService.getMe(request.authUser.sub);
      return { user };
    },
  );
}
