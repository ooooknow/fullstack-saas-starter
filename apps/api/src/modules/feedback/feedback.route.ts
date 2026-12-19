import { SubmitFeedbackInputSchema, SubmitFeedbackResponseSchema } from "@app/contract";
import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { nanoid } from "nanoid";
import type { AppDatabase } from "../../db/client.js";
import { feedbackEntries } from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";
import type { SystemSettingsService } from "../../shared/system-settings.js";

/** 用户反馈提交：真实落库，Admin 收件箱处理；不再依赖 mailto/复制 */
export function registerFeedbackRoutes(
  app: FastifyInstance,
  deps: {
    db: AppDatabase;
    authenticate: preHandlerHookHandler;
    settingsService?: SystemSettingsService;
  },
): void {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.post(
    "/api/v1/feedback",
    {
      preHandler: [deps.authenticate],
      schema: {
        tags: ["Feedback"],
        summary: "提交用户反馈（落库，由 Admin 收件箱处理）",
        body: SubmitFeedbackInputSchema,
        response: { 201: SubmitFeedbackResponseSchema },
      },
    },
    async (request, reply) => {
      if (!request.authUser) throw new AppError(401, "UNAUTHORIZED", "Authentication required");
      if (deps.settingsService) {
        const settings = await deps.settingsService.get();
        if (!settings.feedbackEnabled) {
          throw new AppError(403, "FEEDBACK_DISABLED", "Feedback submission is disabled");
        }
      }
      const [created] = await deps.db
        .insert(feedbackEntries)
        .values({
          id: `fb_${nanoid(20)}`,
          userId: request.authUser.sub,
          type: request.body.type,
          content: request.body.content.trim(),
        })
        .returning({ id: feedbackEntries.id });
      if (!created) {
        throw new AppError(500, "FEEDBACK_CREATE_FAILED", "Failed to save feedback");
      }
      return reply.status(201).send({ ok: true as const, id: created.id });
    },
  );
}
