import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import scalarReference from "@scalar/fastify-api-reference";
import Fastify, { type FastifyInstance } from "fastify";
import {
  type ZodTypeProvider,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";
import { type AppEnv, loadEnv } from "./config/env.js";
import { registerHealthRoutes } from "./modules/health/health.route.js";
import { AppError } from "./shared/errors.js";

export interface BuildAppOptions {
  env?: AppEnv;
  serviceName?: string;
}

/**
 * 显式依赖工厂函数（零 fastify.decorate 隐式类型魔法，AI 与 Vitest 极度友好）。
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
    genReqId: (req) => (req.headers["x-request-id"] as string | undefined) ?? crypto.randomUUID(),
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, {
    origin: [env.WEB_ORIGIN, env.ADMIN_ORIGIN],
    credentials: true,
  });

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
    request.log.error({ err }, "Unhandled server error");
    return reply.status(500).send({
      code: "INTERNAL_SERVER_ERROR",
      message: "Internal server error",
      requestId: request.id,
    });
  });

  registerHealthRoutes(app, options.serviceName ?? "fullstack-saas-starter-api");

  return app;
}
