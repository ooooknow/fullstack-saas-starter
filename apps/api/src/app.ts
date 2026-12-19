import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import scalarReference from "@scalar/fastify-api-reference";
import { sql } from "drizzle-orm";
import Fastify, { type FastifyInstance } from "fastify";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { type AppEnv, assertProductionSafety, loadEnv, parseTrustProxy } from "./config/env.js";
import type { AppDatabase } from "./db/client.js";
import { AdminMetricsService } from "./modules/admin/admin.metrics.js";
import { registerAdminRoutes } from "./modules/admin/admin.route.js";
import { type AdminDomainPort, AdminService } from "./modules/admin/admin.service.js";
import { BullMqQueueInspector, type QueueInspector } from "./modules/admin/queue-inspector.js";
import { createAuthenticateHook } from "./modules/auth/auth.guard.js";
import {
  type AuthUserRepository,
  DrizzleAuthUserRepository,
  InMemoryAuthUserRepository,
} from "./modules/auth/auth.repository.js";
import { registerAuthRoutes } from "./modules/auth/auth.route.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { recordAuthEvent } from "./modules/auth/auth-events.js";
import { GoogleOAuthService } from "./modules/auth/google-oauth.service.js";
import { createRequireRecentMfa } from "./modules/auth/mfa.guard.js";
import { InMemoryMfaRecentStore, type MfaRecentStore } from "./modules/auth/mfa.recent.store.js";
import { MfaService } from "./modules/auth/mfa.service.js";
import { InMemoryOAuthStateStore, type OAuthStateStore } from "./modules/auth/oauth-state.store.js";
import { PasswordResetService } from "./modules/auth/password-reset.service.js";
import {
  InMemoryPasswordResetStore,
  type PasswordResetStore,
} from "./modules/auth/password-reset.store.js";
import {
  InMemorySessionVersionStore,
  type SessionVersionStore,
} from "./modules/auth/session-version.store.js";
import { JwtTokenService } from "./modules/auth/token.service.js";
import {
  InMemoryTokenBlacklistStore,
  type TokenBlacklistStore,
} from "./modules/auth/token-blacklist.js";
import { registerConfigRoutes } from "./modules/config/config.route.js";
import { registerFeedbackRoutes } from "./modules/feedback/feedback.route.js";
import { type ReadinessProbe, registerHealthRoutes } from "./modules/health/health.route.js";
import { registerQuotaRoutes } from "./modules/quota/quota.route.js";
import { createEmailProvider, type EmailProvider } from "./shared/email/email.provider.js";
import { AppError } from "./shared/errors.js";
import { createIpRateLimitHook } from "./shared/ip-rate-limiter.js";
import { ApiMetrics, registerMetricsRoute } from "./shared/metrics.js";
import {
  InMemoryQuotaRedis,
  QuotaLimiterService,
  type QuotaPolicy,
  type RedisEvalLike,
} from "./shared/quota-limiter.js";
import {
  InMemoryStorageProvider,
  MAX_UPLOAD_SIZE_BYTES,
  type StorageProvider,
} from "./shared/storage/storage.port.js";
import { SystemSettingsService } from "./shared/system-settings.js";
import { recordUserEvent } from "./shared/user-events.js";

export interface BuildAppOptions {
  env?: AppEnv;
  serviceName?: string;
  db?: AppDatabase;
  authUsersRepo?: AuthUserRepository;
  redis?: RedisEvalLike;
  tokenBlacklist?: TokenBlacklistStore;
  sessionVersionStore?: SessionVersionStore;
  quotaPolicies?: readonly QuotaPolicy[];
  readinessProbe?: ReadinessProbe;
  queueInspector?: QueueInspector;
  adminDomain?: AdminDomainPort;
  storage?: StorageProvider;
  emailProvider?: EmailProvider | null;
  mfaRecentStore?: MfaRecentStore;
  passwordResetStore?: PasswordResetStore;
  oauthStateStore?: OAuthStateStore;
  metrics?: ApiMetrics;
}

/**
 * 显式依赖工厂函数（零 fastify.decorate 隐式类型魔法，AI 与 Vitest 极度友好）。
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();
  if (env.NODE_ENV === "production") assertProductionSafety(env);

  const app = Fastify({
    logger: env.NODE_ENV !== "test",
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    genReqId: (req) => (req.headers["x-request-id"] as string | undefined) ?? crypto.randomUUID(),
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cookie);
  await app.register(helmet, {
    contentSecurityPolicy: env.NODE_ENV === "production" ? undefined : false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });
  await app.register(cors, {
    origin: [env.WEB_ORIGIN, env.ADMIN_ORIGIN],
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: "1 minute",
    allowList: (request) => request.method === "OPTIONS",
    errorResponseBuilder: (request, context) => ({
      statusCode: 429,
      code: "RATE_LIMITED",
      message: `Too many requests, please retry after ${context.after}`,
      requestId: request.id,
    }),
  });
  await app.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_SIZE_BYTES, files: 1 },
  });

  const apiMetrics = options.metrics ?? new ApiMetrics();
  app.addHook("onResponse", async (request, reply) => {
    apiMetrics.observeRequest(
      request.method,
      request.routeOptions?.url ?? "unknown",
      reply.statusCode,
      reply.elapsedTime,
    );
  });
  registerMetricsRoute(app, { metrics: apiMetrics });

  const enableApiDocs =
    env.ENABLE_API_DOCS !== undefined
      ? env.ENABLE_API_DOCS === "true"
      : env.NODE_ENV !== "production";

  if (enableApiDocs) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: `${options.serviceName ?? "fullstack-saas-starter"} API`,
          version: "1.0.0",
        },
      },
      transform: jsonSchemaTransform,
    });
    await app.register(scalarReference, { routePrefix: "/docs" });
  }

  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("x-request-id", request.id);
    return payload;
  });

  app.setErrorHandler((err, request, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        code: err.code,
        message: err.message,
        requestId: request.id,
      });
    }

    const fastifyErr = err as { code?: string; statusCode?: number; validation?: unknown };
    if (fastifyErr.statusCode === 429 || fastifyErr.code === "RATE_LIMITED") {
      return reply.status(429).send({
        code: "RATE_LIMITED",
        message: err instanceof Error ? err.message : "Too many requests",
        requestId: request.id,
      });
    }
    if (fastifyErr.code === "FST_REQ_FILE_TOO_LARGE") {
      return reply.status(413).send({
        code: "FILE_TOO_LARGE",
        message: "Uploaded file exceeds maximum allowed size",
        requestId: request.id,
      });
    }
    if (fastifyErr.validation || fastifyErr.statusCode === 400) {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: err instanceof Error ? err.message : "Invalid request payload",
        requestId: request.id,
      });
    }

    request.log.error({ err }, "Unhandled server error");
    return reply.status(500).send({
      code: "INTERNAL_SERVER_ERROR",
      message: "Internal server error",
      requestId: request.id,
    });
  });

  const readinessProbe: ReadinessProbe = options.readinessProbe ?? {
    async checkDatabase() {
      if (!options.db) return false;
      await options.db.execute(sql`select 1`);
      return true;
    },
    async checkRedis() {
      const redis = options.redis as { ping?: () => Promise<string> } | undefined;
      if (typeof redis?.ping !== "function") return false;
      return (await redis.ping()) === "PONG";
    },
  };
  registerHealthRoutes(app, options.serviceName ?? "fullstack-saas-starter-api", readinessProbe);

  const tokenService = new JwtTokenService(env);
  const tokenBlacklist = options.tokenBlacklist ?? new InMemoryTokenBlacklistStore();
  const sessionVersionStore = options.sessionVersionStore ?? new InMemorySessionVersionStore();
  const authenticate = createAuthenticateHook({
    tokenService,
    blacklist: tokenBlacklist,
    sessionVersion: sessionVersionStore,
  });

  const redis = options.redis ?? new InMemoryQuotaRedis();
  const quotaLimiter = new QuotaLimiterService(redis);
  registerQuotaRoutes(app, {
    quotaLimiter,
    authenticate,
    policies: options.quotaPolicies ?? [
      { scope: "api_action", limit: 20, windowSeconds: 60 * 60 * 24 },
    ],
  });

  const usersRepo =
    options.authUsersRepo ??
    (options.db ? new DrizzleAuthUserRepository(options.db) : new InMemoryAuthUserRepository());

  if (options.db) {
    const db = options.db;
    const settingsService = new SystemSettingsService(db);
    const mfaService = new MfaService(
      db,
      options.mfaRecentStore ?? new InMemoryMfaRecentStore(),
      env,
      sessionVersionStore,
    );
    const requireRecentMfa =
      env.MFA_ENFORCE_ADMIN === "true" ? createRequireRecentMfa(mfaService) : undefined;

    app.addHook("onRequest", async (request) => {
      const url = request.url;
      if (
        !url.startsWith("/api/v1/") ||
        url.startsWith("/api/v1/admin") ||
        url.startsWith("/api/v1/auth") ||
        url.startsWith("/api/v1/health") ||
        url.startsWith("/api/v1/config")
      ) {
        return;
      }
      const settings = await settingsService.get();
      if (settings.maintenanceMode) {
        throw new AppError(503, "MAINTENANCE_MODE", "Service is under maintenance");
      }
    });
    registerConfigRoutes(app, { settingsService });

    const authIpRateLimit = createIpRateLimitHook({
      redis,
      scope: "auth",
      limit: env.AUTH_RATE_LIMIT_MAX,
      windowSeconds: 60,
    });
    const passwordResetStore = options.passwordResetStore ?? new InMemoryPasswordResetStore();
    const emailProvider =
      options.emailProvider !== undefined ? options.emailProvider : createEmailProvider(env);
    const passwordResetService = new PasswordResetService(
      db,
      passwordResetStore,
      sessionVersionStore,
      emailProvider,
      env.WEB_ORIGIN,
      env.PASSWORD_RESET_TTL_SECONDS,
    );
    const googleOAuthEnabled = Boolean(
      env.GOOGLE_CLIENT_ID.trim() && env.GOOGLE_CLIENT_SECRET.trim(),
    );
    const googleOAuthService = googleOAuthEnabled
      ? new GoogleOAuthService(
          db,
          tokenService,
          sessionVersionStore,
          options.oauthStateStore ?? new InMemoryOAuthStateStore(),
          {
            clientId: env.GOOGLE_CLIENT_ID.trim(),
            clientSecret: env.GOOGLE_CLIENT_SECRET.trim(),
            redirectUri:
              env.GOOGLE_REDIRECT_URI.trim() ||
              `${env.API_PUBLIC_URL.replace(/\/$/, "")}/api/v1/auth/google/callback`,
          },
        )
      : null;
    const storage = options.storage ?? new InMemoryStorageProvider();
    const authService = new AuthService(
      usersRepo,
      tokenService,
      tokenBlacklist,
      sessionVersionStore,
      {
        recordAuthEvent: (input) => recordAuthEvent(db, input),
        recordUserLogin: (userId) => recordUserEvent(db, { userId, type: "LOGIN" }),
      },
    );

    registerAuthRoutes(app, {
      authService,
      authenticate,
      env,
      tokenService,
      tokenBlacklist,
      ipRateLimit: authIpRateLimit,
      storage,
      apiPublicUrl: env.API_PUBLIC_URL,
      avatarAllowedOrigins: env.AVATAR_ALLOWED_ORIGINS.split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
      passwordResetService,
      googleOAuthService,
      googleOAuthEnabled,
      settingsService,
      mfaService,
    });

    const queueInspector =
      options.queueInspector ??
      new BullMqQueueInspector({
        connection: { url: env.REDIS_URL },
        queueNames: env.ADMIN_QUEUE_NAMES.split(",")
          .map((name) => name.trim())
          .filter((name) => name.length > 0),
      });
    app.addHook("onClose", async () => {
      await queueInspector.close();
    });
    const adminService = new AdminService({
      db,
      queueInspector,
      sessionVersion: sessionVersionStore,
      passwordResetService,
      settingsService,
      metricsService: new AdminMetricsService(db),
      domain: options.adminDomain,
    });
    registerAdminRoutes(app, { adminService, authenticate, requireRecentMfa });
    registerFeedbackRoutes(app, { db, authenticate, settingsService });
  } else {
    const authService = new AuthService(
      usersRepo,
      tokenService,
      tokenBlacklist,
      sessionVersionStore,
    );
    registerAuthRoutes(app, { authService, authenticate, env, tokenService, tokenBlacklist });
  }

  return app;
}
