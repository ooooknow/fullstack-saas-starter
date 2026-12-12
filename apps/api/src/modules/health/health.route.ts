import { HealthResponseSchema } from "@starter/contract";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

export function registerHealthRoutes(app: FastifyInstance, serviceName: string) {
  app.withTypeProvider<ZodTypeProvider>().get(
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
}
