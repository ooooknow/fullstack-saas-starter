import { HealthResponseSchema, ReadinessResponseSchema } from "@starter/contract";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

/** 就绪探针依赖：由 app.ts 注入真实 PG/Redis 检查（单测可直接替换） */
export interface ReadinessProbe {
  checkDatabase(): Promise<boolean>;
  checkRedis(): Promise<boolean>;
}

export function registerHealthRoutes(
  app: FastifyInstance,
  serviceName: string,
  readinessProbe?: ReadinessProbe,
) {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.get(
    "/api/v1/health",
    {
      schema: {
        tags: ["System"],
        summary: "服务健康检查",
        response: { 200: HealthResponseSchema },
      },
    },
    async () => ({
      status: "ok" as const,
      service: serviceName,
      version: "1.0.0",
      timestamp: new Date().toISOString(),
    }),
  );

  typed.get(
    "/api/v1/health/ready",
    {
      schema: {
        tags: ["System"],
        summary: "就绪探针：PG 与 Redis 真实探活（异常返回 503 摘流）",
        response: { 200: ReadinessResponseSchema, 503: ReadinessResponseSchema },
      },
    },
    async (request, reply) => {
      const check = async (fn?: () => Promise<boolean>): Promise<"ok" | "down"> => {
        if (!fn) return "down";
        try {
          return (await fn()) ? "ok" : "down";
        } catch (error) {
          request.log.warn({ err: error }, "Readiness probe failed");
          return "down";
        }
      };

      const [database, redis] = await Promise.all([
        check(readinessProbe?.checkDatabase),
        check(readinessProbe?.checkRedis),
      ]);
      const ready = database === "ok" && redis === "ok";

      return reply.status(ready ? 200 : 503).send({
        status: ready ? "ready" : "degraded",
        checks: { database, redis },
        timestamp: new Date().toISOString(),
      });
    },
  );
}
