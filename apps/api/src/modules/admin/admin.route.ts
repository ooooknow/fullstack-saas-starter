import {
  AdminAuditLogsListResponseSchema,
  AdminAuditLogsQuerySchema,
  AdminAuthEventsListResponseSchema,
  AdminAuthEventsQuerySchema,
  AdminFeedbackListResponseSchema,
  AdminFeedbackQuerySchema,
  AdminMetricsQuerySchema,
  AdminMetricsResponseSchema,
  AdminOverviewResponseSchema,
  AdminPaymentEventsListResponseSchema,
  AdminPaymentEventsQuerySchema,
  AdminQueueBulkRetryResponseSchema,
  AdminQueueJobDetailSchema,
  AdminQueueListResponseSchema,
  AdminQueueRetryResponseSchema,
  AdminQueueSnapshotSchema,
  AdminSearchQuerySchema,
  AdminSearchResponseSchema,
  AdminSystemSettingsSchema,
  AdminUpdateFeedbackInputSchema,
  AdminUpdateUserPlanInputSchema,
  AdminUpdateUserQuotaInputSchema,
  AdminUpdateUserRoleInputSchema,
  AdminUpdateUserStatusInputSchema,
  AdminUserDetailSchema,
  AdminUserItemSchema,
  AdminUsersListResponseSchema,
  AdminUsersQuerySchema,
  OkResponseSchema,
} from "@app/contract";
import type { FastifyInstance, FastifyRequest, preHandlerHookHandler } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { AppError } from "../../shared/errors.js";
import { requireRole } from "../auth/auth.guard.js";
import type { AdminServiceApi } from "./admin.service.js";
import type { AdminAuditContext } from "./admin-audit.js";

/** 路由级路径参数（仅用于 400 早失败，不属于共享响应契约） */
const UserIdParamsSchema = z.object({ id: z.string().min(1).max(64) });
const FeedbackIdParamsSchema = z.object({ id: z.string().min(1).max(32) });
const QueueNameParamsSchema = z.object({ name: z.string().min(1).max(64) });
const QueueJobParamsSchema = z.object({
  name: z.string().min(1).max(64),
  jobId: z.string().min(1).max(128),
});

function toAuditContext(request: FastifyRequest): AdminAuditContext {
  if (!request.authUser) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }
  return {
    actorId: request.authUser.sub,
    requestId: request.id,
    ip: request.ip,
    userAgent:
      typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"] : undefined,
  };
}

/**
 * Admin 运营后台路由：全路由统一 [authenticate, requireRole("ADMIN")] 双层守卫。
 * 业务分支全部收敛在 AdminService（含 404 用户/任务不存在），路由层只做契约校验与转发。
 */
export function registerAdminRoutes(
  app: FastifyInstance,
  deps: {
    adminService: AdminServiceApi;
    authenticate: preHandlerHookHandler;
    requireRecentMfa?: preHandlerHookHandler;
  },
) {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const adminOnly = [deps.authenticate, requireRole("ADMIN")];
  const adminSensitive = deps.requireRecentMfa ? [...adminOnly, deps.requireRecentMfa] : adminOnly;

  typed.get(
    "/api/v1/admin/overview",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "运营总览：用户数 / PRO 数 / 支付事件数 / 失败队列数",
        response: { 200: AdminOverviewResponseSchema },
      },
    },
    async () => deps.adminService.getOverview(),
  );

  typed.get(
    "/api/v1/admin/search",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "Admin 全局搜索（用户 / 反馈 / 审计）",
        querystring: AdminSearchQuerySchema,
        response: { 200: AdminSearchResponseSchema },
      },
    },
    async (request) => deps.adminService.search(request.query),
  );

  typed.get(
    "/api/v1/admin/users",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "分页查询用户（邮箱搜索 + 套餐过滤，零密码哈希泄露）",
        querystring: AdminUsersQuerySchema,
        response: { 200: AdminUsersListResponseSchema },
      },
    },
    async (request) => deps.adminService.listUsers(request.query),
  );

  typed.get(
    "/api/v1/admin/users/:id",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "用户详情：状态、配额覆盖、业务计数与最近审计",
        params: UserIdParamsSchema,
        response: { 200: AdminUserDetailSchema },
      },
    },
    async (request) => deps.adminService.getUserDetail(request.params.id),
  );

  typed.patch(
    "/api/v1/admin/users/:id/plan",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "人工切换用户套餐（FREE / PRO）",
        params: UserIdParamsSchema,
        body: AdminUpdateUserPlanInputSchema,
        response: { 200: AdminUserItemSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.updateUserPlan(
        audit.actorId,
        request.params.id,
        request.body.planTier,
        audit,
      );
    },
  );

  typed.patch(
    "/api/v1/admin/users/:id/role",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "管理员调整用户角色（禁止自我降级与最后管理员移除）",
        params: UserIdParamsSchema,
        body: AdminUpdateUserRoleInputSchema,
        response: { 200: AdminUserItemSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.updateUserRole(
        audit.actorId,
        request.params.id,
        request.body.role,
        audit,
      );
    },
  );

  typed.patch(
    "/api/v1/admin/users/:id/status",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "管理员禁用/启用/软删除用户（bump 会话版本）",
        params: UserIdParamsSchema,
        body: AdminUpdateUserStatusInputSchema,
        response: { 200: AdminUserItemSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.updateUserStatus(
        audit.actorId,
        request.params.id,
        request.body.status,
        audit,
      );
    },
  );

  typed.put(
    "/api/v1/admin/users/:id/quota",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "管理员调整用户配额覆盖（null 表示继承计划默认值）",
        params: UserIdParamsSchema,
        body: AdminUpdateUserQuotaInputSchema,
        response: { 200: AdminUserDetailSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.updateUserQuota(
        audit.actorId,
        request.params.id,
        request.body.quotas,
        audit,
      );
    },
  );

  typed.post(
    "/api/v1/admin/users/:id/password-reset",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "管理员触发一次性密码重置邮件（未配置邮件通道时 503）",
        params: UserIdParamsSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      await deps.adminService.sendPasswordReset(audit.actorId, request.params.id, audit);
      return { ok: true as const };
    },
  );

  typed.post(
    "/api/v1/admin/users/:id/force-logout",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "强制用户下线（bump 会话版本，旧 Access/Refresh 立即失效）",
        params: UserIdParamsSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      await deps.adminService.forceLogout(audit.actorId, request.params.id, audit);
      return { ok: true as const };
    },
  );

  typed.get(
    "/api/v1/admin/audit-logs",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "Admin 操作审计日志（只追加，只读分页）",
        querystring: AdminAuditLogsQuerySchema,
        response: { 200: AdminAuditLogsListResponseSchema },
      },
    },
    async (request) => deps.adminService.listAuditLogs(request.query),
  );

  typed.get(
    "/api/v1/admin/settings",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "读取系统设置与功能开关（不含密钥）",
        response: { 200: AdminSystemSettingsSchema },
      },
    },
    async () => deps.adminService.getSettings(),
  );

  typed.get(
    "/api/v1/admin/auth-events",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "认证安全事件（登录成功/失败、禁用/删除等）",
        querystring: AdminAuthEventsQuerySchema,
        response: { 200: AdminAuthEventsListResponseSchema },
      },
    },
    async (request) => deps.adminService.listAuthEvents(request.query),
  );

  typed.put(
    "/api/v1/admin/settings",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "更新系统设置与功能开关（白名单）",
        body: AdminSystemSettingsSchema,
        response: { 200: AdminSystemSettingsSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.updateSettings(audit.actorId, request.body, audit);
    },
  );

  typed.get(
    "/api/v1/admin/feedback",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "反馈收件箱（状态/类型过滤）",
        querystring: AdminFeedbackQuerySchema,
        response: { 200: AdminFeedbackListResponseSchema },
      },
    },
    async (request) => deps.adminService.listFeedback(request.query),
  );

  typed.patch(
    "/api/v1/admin/feedback/:id",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "更新反馈处理状态与备注",
        params: FeedbackIdParamsSchema,
        body: AdminUpdateFeedbackInputSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      await deps.adminService.updateFeedback(audit.actorId, request.params.id, request.body, audit);
      return { ok: true as const };
    },
  );

  typed.get(
    "/api/v1/admin/payment-events",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "支付幂等日志只读分页审计（按处理时间倒序）",
        querystring: AdminPaymentEventsQuerySchema,
        response: { 200: AdminPaymentEventsListResponseSchema },
      },
    },
    async (request) => deps.adminService.listPaymentEvents(request.query),
  );

  typed.get(
    "/api/v1/admin/queues",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "列出所有受监控队列与四态计数",
        response: { 200: AdminQueueListResponseSchema },
      },
    },
    async () => deps.adminService.listQueues(),
  );

  typed.get(
    "/api/v1/admin/queues/:name",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "指定队列快照与最近失败任务",
        params: QueueNameParamsSchema,
        response: { 200: AdminQueueSnapshotSchema },
      },
    },
    async (request) => deps.adminService.getQueueSnapshot(request.params.name),
  );

  typed.get(
    "/api/v1/admin/queues/:name/jobs/:jobId",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "队列任务详情",
        params: QueueJobParamsSchema,
        response: { 200: AdminQueueJobDetailSchema },
      },
    },
    async (request) => deps.adminService.getQueueJob(request.params.name, request.params.jobId),
  );

  typed.post(
    "/api/v1/admin/queues/:name/jobs/:jobId/retry",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "重试指定队列任务",
        params: QueueJobParamsSchema,
        response: { 200: AdminQueueRetryResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.retryQueueJob(
        request.params.name,
        request.params.jobId,
        audit.actorId,
        audit,
      );
    },
  );

  typed.post(
    "/api/v1/admin/queues/:name/jobs/retry-failed",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "批量重试队列失败任务",
        params: QueueNameParamsSchema,
        response: { 200: AdminQueueBulkRetryResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      return deps.adminService.retryAllFailedJobs(request.params.name, audit.actorId, audit);
    },
  );

  typed.post(
    "/api/v1/admin/queues/:name/pause",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "暂停队列",
        params: QueueNameParamsSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      await deps.adminService.pauseQueue(request.params.name, audit.actorId, audit);
      return { ok: true as const };
    },
  );

  typed.post(
    "/api/v1/admin/queues/:name/resume",
    {
      preHandler: adminSensitive,
      schema: {
        tags: ["Admin"],
        summary: "恢复队列",
        params: QueueNameParamsSchema,
        response: { 200: OkResponseSchema },
      },
    },
    async (request) => {
      const audit = toAuditContext(request);
      await deps.adminService.resumeQueue(request.params.name, audit.actorId, audit);
      return { ok: true as const };
    },
  );

  typed.get(
    "/api/v1/admin/metrics",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "运营指标：趋势、增长、活跃、激活漏斗与留存（非商业口径）",
        querystring: AdminMetricsQuerySchema,
        response: { 200: AdminMetricsResponseSchema },
      },
    },
    async (request) => deps.adminService.getMetrics(request.query),
  );

  typed.get(
    "/api/v1/admin/metrics/export",
    {
      preHandler: adminOnly,
      schema: {
        tags: ["Admin"],
        summary: "导出运营指标 CSV（UTF-8 BOM）",
        querystring: AdminMetricsQuerySchema,
      },
    },
    async (request, reply) => {
      const result = await deps.adminService.exportMetrics(request.query);
      const encoded = encodeURIComponent(result.filename);
      return reply
        .type("text/csv; charset=utf-8")
        .header("Content-Disposition", `attachment; filename*=UTF-8''${encoded}`)
        .send(result.body);
    },
  );
}
