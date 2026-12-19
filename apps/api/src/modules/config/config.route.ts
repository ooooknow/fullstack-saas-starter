import { PublicConfigResponseSchema } from "@app/contract";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import type { SystemSettingsService } from "../../shared/system-settings.js";

/** 公开运行配置：公告/维护状态/入口开关，不包含任何敏感配置 */
export function registerConfigRoutes(
  app: FastifyInstance,
  deps: { settingsService: SystemSettingsService },
): void {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/api/v1/config/public",
    {
      schema: {
        tags: ["Config"],
        summary: "公开运行配置（公告、维护模式与入口开关）",
        response: { 200: PublicConfigResponseSchema },
      },
    },
    async () => deps.settingsService.get(),
  );
}
