import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import scalarReference from "@scalar/fastify-api-reference";
import Fastify, { type FastifyInstance } from "fastify";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { type AppEnv, loadEnv, parseTrustProxy } from "./config/env.js";
import type { AppDatabase } from "./db/client.js";
import { createAuthenticateHook } from "./modules/auth/auth.guard.js";
import { registerAuthRoutes } from "./modules/auth/auth.route.js";
import {
  AuthService,
  type AuthUserRepository,
  DrizzleAuthUserRepository,
  InMemoryAuthUserRepository,
} from "./modules/auth/auth.service.js";
import { JwtTokenService } from "./modules/auth/token.service.js";
import {
  InMemoryTokenBlacklistStore,
  type TokenBlacklistStore,
} from "./modules/auth/token-blacklist.js";
import { type ReadinessProbe, registerHealthRoutes } from "./modules/health/health.route.js";
import { registerQuotaRoutes } from "./modules/quota/quota.route.js";
import { AppError } from "./shared/errors.js";
import {
  InMemoryQuotaRedis,
  QuotaLimiterService,
  type QuotaPolicy,
  type RedisEvalLike,
} from "./shared/quota-limiter.js";
import { MAX_UPLOAD_SIZE_BYTES } from "./shared/storage/storage.port.js";

export interface BuildAppOptions {
  env?: AppEnv;
  serviceName?: string;
  db?: AppDatabase;
  authUsersRepo?: AuthUserRepository;
  redis?: RedisEvalLike;
  tokenBlacklist?: TokenBlacklistStore;
  quotaPolicies?: readonly QuotaPolicy[];
  readinessProbe?: ReadinessProbe;
}

/**
 * 显式依赖工厂函数（零 fastify.decorate 隐式类型魔法，AI 与 Vitest 极度友好）。
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();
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
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: "1 minute",
    errorResponseBuilder: (request, context) => ({
      statusCode: 429,
      code: "RATE_LIMITED",
      message: `Too many requests, please retry after ${context.after}`,
      requestId: request.id,
    }),
  });
  await app.register(multipart, {
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES,
      files: 1,
    },
  });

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

  registerHealthRoutes(
    app,
    options.serviceName ?? "fullstack-saas-starter-api",
    options.readinessProbe,
  );

  const tokenService = new JwtTokenService(env);
  const tokenBlacklist = options.tokenBlacklist ?? new InMemoryTokenBlacklistStore();
  const authenticate = createAuthenticateHook({
    tokenService,
    blacklist: tokenBlacklist,
  });

  const usersRepo =
    options.authUsersRepo ??
    (options.db ? new DrizzleAuthUserRepository(options.db) : new InMemoryAuthUserRepository());
  const authService = new AuthService(usersRepo, tokenService, tokenBlacklist);
  registerAuthRoutes(app, { authService, authenticate, env });

  const quotaLimiter = new QuotaLimiterService(options.redis ?? new InMemoryQuotaRedis());
  registerQuotaRoutes(app, {
    quotaLimiter,
    authenticate,
    policies: options.quotaPolicies ?? [
      { scope: "api_action", limit: 20, windowSeconds: 60 * 60 * 24 },
    ],
  });

  return app;
}
