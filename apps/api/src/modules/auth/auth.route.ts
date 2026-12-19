import {
  AuthConfigResponseSchema,
  AuthSessionResponseSchema,
  ForgotPasswordInputSchema,
  LoginInputSchema,
  LogoutInputSchema,
  MeResponseSchema,
  MfaDisableInputSchema,
  MfaSetupResponseSchema,
  MfaStatusResponseSchema,
  MfaVerifyInputSchema,
  MfaVerifyResponseSchema,
  OkResponseSchema,
  RefreshTokenInputSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
  SessionProbeResponseSchema,
  UpdateMeInputSchema,
} from "@app/contract";
import type { FastifyInstance, FastifyReply, preHandlerHookHandler } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import {
  type StorageProvider,
  validateAndBuildUploadKey,
} from "../../shared/storage/storage.port.js";
import type { SystemSettingsService } from "../../shared/system-settings.js";
import {
  type AuthCookieNames,
  DEFAULT_AUTH_COOKIES,
  extractAccessToken,
  LEGACY_AUTH_COOKIES,
} from "./auth.guard.js";
import {
  AVATAR_EXTENSION_BY_MIME,
  buildAvatarUrl,
  decodeAvatarToken,
  detectAvatarMime,
  isAllowedAvatarUrl,
} from "./auth.profile.js";
import type { AuthService } from "./auth.service.js";
import type { GoogleOAuthService } from "./google-oauth.service.js";
import type { MfaService } from "./mfa.service.js";
import type { PasswordResetService } from "./password-reset.service.js";
import type { JwtTokenService } from "./token.service.js";
import type { TokenBlacklistStore } from "./token-blacklist.js";

function setAuthCookies(
  reply: FastifyReply,
  tokens: { accessToken: string; refreshToken: string },
  env: AppEnv,
  cookieNames: AuthCookieNames,
) {
  const isProd = env.NODE_ENV === "production";
  // 空串绝不下发 Domain，避免本机开发把 Cookie 错误绑定到空域
  const domain = env.COOKIE_DOMAIN || undefined;
  reply.setCookie(cookieNames.accessCookieName, tokens.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    domain,
    path: "/",
    maxAge: env.JWT_ACCESS_TTL_SECONDS,
  });
  reply.setCookie(cookieNames.refreshCookieName, tokens.refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    domain,
    path: "/api/v1/auth",
    maxAge: env.JWT_REFRESH_TTL_SECONDS,
  });
}

function clearAuthCookies(reply: FastifyReply, cookieNames: AuthCookieNames, env: AppEnv) {
  // 清除时必须回带同一 Domain，否则跨子域下发的 Cookie 无法被删除
  const domain = env.COOKIE_DOMAIN || undefined;
  reply.clearCookie(cookieNames.accessCookieName, { path: "/", domain });
  reply.clearCookie(cookieNames.refreshCookieName, { path: "/api/v1/auth", domain });
  reply.clearCookie(LEGACY_AUTH_COOKIES.accessCookieName, { path: "/", domain });
  reply.clearCookie(LEGACY_AUTH_COOKIES.refreshCookieName, { path: "/api/v1/auth", domain });
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    authenticate: preHandlerHookHandler;
    env: AppEnv;
    cookieNames?: AuthCookieNames;
    /** 公开注册/登录接口的 Redis Lua IP 限流守卫（防爆破），可缺省以便单测直连 */
    ipRateLimit?: preHandlerHookHandler;
    storage?: StorageProvider;
    apiPublicUrl?: string;
    avatarAllowedOrigins?: readonly string[];
    passwordResetService?: PasswordResetService;
    googleOAuthService?: GoogleOAuthService | null;
    googleOAuthEnabled?: boolean;
    settingsService?: SystemSettingsService;
    mfaService?: MfaService;
    tokenService?: JwtTokenService;
    tokenBlacklist?: TokenBlacklistStore;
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

  const publicPreHandlers = deps.ipRateLimit ? [deps.ipRateLimit] : [];
  const apiPublicUrl = (deps.apiPublicUrl ?? "http://localhost:4100").replace(/\/$/, "");
  const avatarMimes = new Set(["image/png", "image/jpeg", "image/webp"]);
  const avatarMaxBytes = 2 * 1024 * 1024;
  const avatarMimeByExt: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };

  typed.get(
    "/api/v1/auth/config",
    {
      schema: {
        tags: ["Auth"],
        summary: "公开认证配置（前端据此隐藏未配置的密码重置 / OAuth 入口）",
        response: { 200: AuthConfigResponseSchema },
      },
    },
    async () => ({
      passwordReset: deps.passwordResetService?.emailConfigured ?? false,
      googleOAuth: deps.googleOAuthEnabled ?? false,
    }),
  );

  typed.get(
    "/api/v1/auth/mfa/status",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "查询当前账号 MFA 状态",
        response: { 200: MfaStatusResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser || !deps.mfaService) {
        throw new AppError(503, "MFA_NOT_CONFIGURED", "MFA is not configured");
      }
      if (request.authUser.role !== "ADMIN") {
        throw new AppError(403, "FORBIDDEN", "MFA is available for admin accounts only");
      }
      return deps.mfaService.getStatus(request.authUser.sub);
    },
  );

  typed.post(
    "/api/v1/auth/mfa/setup",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "生成 TOTP 密钥与 otpauth URL（尚未启用）",
        response: { 200: MfaSetupResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser || !deps.mfaService) {
        throw new AppError(503, "MFA_NOT_CONFIGURED", "MFA is not configured");
      }
      if (request.authUser.role !== "ADMIN") {
        throw new AppError(403, "FORBIDDEN", "MFA is available for admin accounts only");
      }
      return deps.mfaService.setup(request.authUser.sub);
    },
  );

  typed.post(
    "/api/v1/auth/mfa/verify",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "验证 TOTP/恢复码并签发已完成 MFA 的会话",
        body: MfaVerifyInputSchema,
        response: { 200: MfaVerifyResponseSchema },
      },
    },
    async (request, reply) => {
      if (!request.authUser || !deps.mfaService) {
        throw new AppError(503, "MFA_NOT_CONFIGURED", "MFA is not configured");
      }
      if (request.authUser.role !== "ADMIN") {
        throw new AppError(403, "FORBIDDEN", "MFA is available for admin accounts only");
      }
      const result = await deps.mfaService.verify(request.authUser.sub, request.body.code);
      const session = await deps.authService.issueMfaSession(request.authUser.sub);
      setAuthCookies(reply, session.tokens, deps.env, cookieNames);
      return reply.status(200).send({
        ...session,
        mfaRequired: false as const,
        recoveryCodes: result.recoveryCodes,
        recentUntil: result.recentUntil,
      });
    },
  );

  typed.post(
    "/api/v1/auth/mfa/disable",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "使用有效 TOTP/恢复码关闭 MFA",
        body: MfaDisableInputSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser || !deps.mfaService) {
        throw new AppError(503, "MFA_NOT_CONFIGURED", "MFA is not configured");
      }
      if (request.authUser.role !== "ADMIN") {
        throw new AppError(403, "FORBIDDEN", "MFA is available for admin accounts only");
      }
      await deps.mfaService.disable(request.authUser.sub, request.body.code);
      return { ok: true as const };
    },
  );

  typed.post(
    "/api/v1/auth/register",
    {
      preHandler: publicPreHandlers,
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "邮箱注册并签发双 Token（Cookie + Bearer）",
        body: RegisterInputSchema,
        response: { 201: AuthSessionResponseSchema },
      },
    },
    async (request, reply) => {
      if (deps.settingsService) {
        const settings = await deps.settingsService.get();
        if (settings.maintenanceMode || !settings.registrationEnabled) {
          throw new AppError(403, "REGISTRATION_DISABLED", "Registration is currently disabled");
        }
      }
      const session = await deps.authService.register(request.body, {
        ip: request.ip,
        userAgent:
          typeof request.headers["user-agent"] === "string"
            ? request.headers["user-agent"]
            : undefined,
      });
      setAuthCookies(reply, session.tokens, deps.env, cookieNames);
      return reply.status(201).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/login",
    {
      preHandler: publicPreHandlers,
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "邮箱密码登录并签发双 Token",
        body: LoginInputSchema,
        response: { 200: AuthSessionResponseSchema },
      },
    },
    async (request, reply) => {
      const session = await deps.authService.login(request.body, {
        ip: request.ip,
        userAgent:
          typeof request.headers["user-agent"] === "string"
            ? request.headers["user-agent"]
            : undefined,
      });
      setAuthCookies(reply, session.tokens, deps.env, cookieNames);
      return reply.status(200).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/demo",
    {
      config: authRateLimitConfig,
      preHandler: deps.ipRateLimit ? [deps.ipRateLimit] : undefined,
      schema: {
        tags: ["Auth"],
        summary: "演示模式免密登录（仅 DEMO_MODE=true 时开放）",
        response: { 200: AuthSessionResponseSchema },
      },
    },
    async (_request, reply) => {
      if (deps.env.DEMO_MODE !== "true") {
        throw new AppError(
          403,
          "DEMO_MODE_DISABLED",
          "Demo mode is not enabled on this deployment",
        );
      }
      const session = await deps.authService.loginAsDemo();
      setAuthCookies(reply, session.tokens, deps.env, cookieNames);
      return reply.status(200).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/refresh",
    {
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "Refresh Token 轮换并立即吊销旧 jti",
        body: RefreshTokenInputSchema.optional(),
        response: { 200: AuthSessionResponseSchema },
      },
    },
    async (request, reply) => {
      const refreshToken =
        request.body?.refreshToken ?? request.cookies?.[cookieNames.refreshCookieName];

      if (!refreshToken) {
        throw new AppError(401, "MISSING_REFRESH_TOKEN", "Refresh token is required");
      }

      const session = await deps.authService.refresh(refreshToken);
      setAuthCookies(reply, session.tokens, deps.env, cookieNames);
      return reply.status(200).send(session);
    },
  );

  typed.post(
    "/api/v1/auth/password-reset/request",
    {
      preHandler: publicPreHandlers,
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "请求密码重置邮件（统一 202，防账号枚举）",
        body: ForgotPasswordInputSchema,
        response: { 202: OkResponseSchema },
      },
    },
    async (request, reply) => {
      if (!deps.passwordResetService?.emailConfigured) {
        throw new AppError(
          503,
          "EMAIL_NOT_CONFIGURED",
          "Password reset email is not configured on this deployment",
        );
      }
      await deps.passwordResetService.request(request.body.email);
      return reply.status(202).send({ ok: true as const });
    },
  );

  typed.post(
    "/api/v1/auth/password-reset/confirm",
    {
      preHandler: publicPreHandlers,
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "使用一次性 token 重置密码并吊销旧 Refresh Token",
        body: ResetPasswordInputSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      if (!deps.passwordResetService) {
        throw new AppError(
          503,
          "EMAIL_NOT_CONFIGURED",
          "Password reset is not configured on this deployment",
        );
      }
      await deps.passwordResetService.reset(request.body.token, request.body.newPassword);
      return { ok: true as const };
    },
  );

  typed.get(
    "/api/v1/auth/google/start",
    {
      schema: {
        tags: ["Auth"],
        summary: "跳转 Google OAuth 授权页（Authorization Code + PKCE/State）",
      },
    },
    async (_request, reply) => {
      if (!deps.googleOAuthService) {
        throw new AppError(503, "OAUTH_NOT_CONFIGURED", "Google OAuth is not configured");
      }
      const { url, state } = await deps.googleOAuthService.createAuthorizationUrl();
      reply.setCookie(cookieNames.oauthStateCookieName, state, {
        httpOnly: true,
        sameSite: "lax",
        secure: deps.env.NODE_ENV === "production",
        domain: deps.env.COOKIE_DOMAIN || undefined,
        path: "/api/v1/auth/google",
        maxAge: 600,
      });
      return reply.redirect(url);
    },
  );

  typed.get(
    "/api/v1/auth/google/callback",
    {
      schema: {
        tags: ["Auth"],
        summary: "Google OAuth 回调：校验 State、绑定邮箱并签发会话",
        querystring: z.object({
          code: z.string().optional(),
          state: z.string().optional(),
          error: z.string().optional(),
        }),
      },
    },
    async (request, reply) => {
      const fallback = `${deps.env.WEB_ORIGIN.replace(/\/$/, "")}/login?oauth=error`;
      const { code, state, error } = request.query;
      const cookieState = request.cookies?.[cookieNames.oauthStateCookieName];
      reply.clearCookie(cookieNames.oauthStateCookieName, {
        path: "/api/v1/auth/google",
        domain: deps.env.COOKIE_DOMAIN || undefined,
      });
      if (
        error ||
        !code ||
        !state ||
        !cookieState ||
        cookieState !== state ||
        !deps.googleOAuthService
      ) {
        return reply.redirect(fallback);
      }
      try {
        const session = await deps.googleOAuthService.handleCallback(code, state);
        setAuthCookies(reply, session.tokens, deps.env, cookieNames);
        return reply.redirect(`${deps.env.WEB_ORIGIN.replace(/\/$/, "")}/spaces`);
      } catch {
        return reply.redirect(fallback);
      }
    },
  );

  typed.post(
    "/api/v1/auth/logout",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "登出并吊销当前 Access 与 Refresh Token",
        body: LogoutInputSchema.optional(),
        response: { 200: OkResponseSchema },
      },
    },
    async (request, reply) => {
      const refreshToken =
        request.body?.refreshToken ??
        request.cookies?.[cookieNames.refreshCookieName] ??
        request.cookies?.[LEGACY_AUTH_COOKIES.refreshCookieName];

      await deps.authService.logout({
        accessClaims: request.authUser,
        refreshToken,
      });
      clearAuthCookies(reply, cookieNames, deps.env);
      return reply.status(200).send({ ok: true as const });
    },
  );

  typed.post(
    "/api/v1/auth/session",
    {
      config: authRateLimitConfig,
      schema: {
        tags: ["Auth"],
        summary: "匿名会话探测（未登录返回 200 + user=null）",
        response: { 200: SessionProbeResponseSchema },
      },
    },
    async (request, reply) => {
      const accessToken = extractAccessToken(request, cookieNames.accessCookieName);
      if (accessToken && deps.tokenService) {
        try {
          const claims = await deps.tokenService.verifyAccess(accessToken);
          if (!(await deps.tokenBlacklist?.isRevoked(claims.jti))) {
            return { user: await deps.authService.getMe(claims.sub) };
          }
        } catch {
          // 访问令牌过期或无效时继续尝试刷新令牌
        }
      }

      const refreshToken =
        request.cookies?.[cookieNames.refreshCookieName] ??
        request.cookies?.[LEGACY_AUTH_COOKIES.refreshCookieName];
      if (!refreshToken) return { user: null };

      try {
        const session = await deps.authService.refresh(refreshToken);
        setAuthCookies(reply, session.tokens, deps.env, cookieNames);
        return { user: session.user };
      } catch {
        return { user: null };
      }
    },
  );

  typed.get(
    "/api/v1/auth/me",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "获取当前登录用户资料",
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

  typed.patch(
    "/api/v1/auth/me",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "更新当前用户昵称/头像 URL",
        body: UpdateMeInputSchema,
        response: { 200: MeResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser) throw new AppError(401, "UNAUTHORIZED", "Authentication required");
      if (
        request.body.avatarUrl &&
        !isAllowedAvatarUrl(request.body.avatarUrl, apiPublicUrl, deps.avatarAllowedOrigins ?? [])
      ) {
        throw new AppError(400, "INVALID_AVATAR_URL", "Avatar URL is not allowed");
      }
      const user = await deps.authService.updateProfile(request.authUser.sub, request.body);
      return { user };
    },
  );

  typed.post(
    "/api/v1/auth/me/avatar",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Auth"],
        summary: "上传头像（PNG/JPEG/WebP，≤2MB，复用 storage port）",
        response: { 200: MeResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser) throw new AppError(401, "UNAUTHORIZED", "Authentication required");
      if (!deps.storage) {
        throw new AppError(503, "AVATAR_UPLOAD_UNAVAILABLE", "Avatar storage is not configured");
      }
      let file: Awaited<ReturnType<typeof request.file>>;
      try {
        file = await request.file({ limits: { fileSize: avatarMaxBytes } });
      } catch (error) {
        if ((error as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
          throw new AppError(413, "AVATAR_TOO_LARGE", "Avatar must be 2MB or smaller");
        }
        throw error;
      }
      if (!file) throw new AppError(400, "AVATAR_REQUIRED", "Avatar file is required");
      let buffer: Buffer;
      try {
        buffer = await file.toBuffer();
      } catch (error) {
        if ((error as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
          throw new AppError(413, "AVATAR_TOO_LARGE", "Avatar must be 2MB or smaller");
        }
        throw error;
      }
      const detected = detectAvatarMime(buffer);
      const declared = file.mimetype.split(";")[0]?.trim().toLowerCase() ?? "";
      if (!detected || detected !== declared) {
        throw new AppError(
          415,
          "INVALID_AVATAR_TYPE",
          "Avatar must be a real PNG, JPEG, or WebP image",
        );
      }
      const key = validateAndBuildUploadKey({
        userId: request.authUser.sub,
        filename: `avatar.${AVATAR_EXTENSION_BY_MIME[detected]}`,
        mimeType: detected,
        sizeBytes: buffer.byteLength,
        maxSizeBytes: avatarMaxBytes,
        allowedMimes: avatarMimes,
        keyPrefix: "avatars",
      });
      await deps.storage.putObject({ key, body: buffer, contentType: detected });
      const user = await deps.authService.updateProfile(request.authUser.sub, {
        avatarUrl: buildAvatarUrl(apiPublicUrl, key),
      });
      return { user };
    },
  );

  typed.get(
    "/api/v1/avatars/:token",
    {
      schema: {
        tags: ["Auth"],
        summary: "读取公开头像对象（不可猜测的 base64url key）",
        params: z.object({ token: z.string().min(10).max(512) }),
      },
    },
    async (request, reply) => {
      if (!deps.storage) {
        throw new AppError(503, "AVATAR_UPLOAD_UNAVAILABLE", "Avatar storage is not configured");
      }
      const key = decodeAvatarToken(request.params.token);
      if (!key) throw new AppError(404, "AVATAR_NOT_FOUND", "Avatar not found");
      const ext = key.split(".").pop()?.toLowerCase() ?? "";
      const mime = avatarMimeByExt[ext] ?? "application/octet-stream";
      const body = await deps.storage.getObject(key);
      return reply
        .type(mime)
        .header("cache-control", "public, max-age=31536000, immutable")
        .send(body);
    },
  );
}
