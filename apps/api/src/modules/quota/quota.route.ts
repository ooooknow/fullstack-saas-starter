import { QuotaSnapshotResponseSchema } from "@starter/contract";
import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { AppError } from "../../shared/errors.js";
import type { QuotaLimiterService, QuotaPolicy } from "../../shared/quota-limiter.js";

export function registerQuotaRoutes(
  app: FastifyInstance,
  deps: {
    quotaLimiter: QuotaLimiterService;
    authenticate: preHandlerHookHandler;
    policies: readonly QuotaPolicy[];
  },
) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/api/v1/quota/me",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Quota"],
        summary: "Inspect current user quota buckets without consuming quota",
        response: { 200: QuotaSnapshotResponseSchema },
      },
    },
    async (request) => {
      if (!request.authUser) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required");
      }
      return deps.quotaLimiter.getSnapshot({
        userId: request.authUser.sub,
        planTier: request.authUser.planTier,
        policies: deps.policies,
      });
    },
  );
}
