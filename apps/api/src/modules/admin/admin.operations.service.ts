import type {
  AdminAuditLogItem,
  AdminAuditLogsListResponse,
  AdminAuditLogsQuery,
  AdminAuthEventsListResponse,
  AdminAuthEventsQuery,
  AdminFeedbackListResponse,
  AdminFeedbackQuery,
  AdminMetricsQuery,
  AdminMetricsResponse,
  AdminPaymentEventItem,
  AdminPaymentEventsListResponse,
  AdminPaymentEventsQuery,
  AdminQueueBulkRetryResponse,
  AdminQueueJobDetail,
  AdminQueueListResponse,
  AdminQueueRetryResponse,
  AdminQueueSnapshot,
  AdminSearchItem,
  AdminSearchQuery,
  AdminSearchResponse,
  AdminSystemSettings,
  AdminUpdateFeedbackInput,
  FeedbackItem,
} from "@app/contract";
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  adminAuditLogs,
  authEvents,
  feedbackEntries,
  paymentEvents,
  users,
} from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";
import { buildPaginatedResult, escapeLike, getPaginationOffset } from "../../shared/pagination.js";
import { redactSensitiveRecord } from "../../shared/redaction.js";
import type { SystemSettingsService } from "../../shared/system-settings.js";
import type { AdminMetricsService } from "./admin.metrics.js";
import {
  readPaymentSummary,
  toAdminAuditLogItem,
  toPayloadRecord,
} from "./admin.service.shared.js";
import { type AdminAuditContext, recordAdminAudit } from "./admin-audit.js";
import type { QueueInspector } from "./queue-inspector.js";

export interface AdminOperationsDeps {
  db: AppDatabase;
  queueInspector: QueueInspector;
  settingsService: SystemSettingsService;
  metricsService: AdminMetricsService;
}

/** 内容/反馈/设置/支付/审计/队列/指标运营能力；用户治理保留在 AdminService。 */
export class AdminOperationsService {
  protected readonly db: AppDatabase;
  protected readonly queueInspector: QueueInspector;
  protected readonly settingsService: SystemSettingsService;
  protected readonly metricsService: AdminMetricsService;

  constructor(deps: AdminOperationsDeps) {
    this.db = deps.db;
    this.queueInspector = deps.queueInspector;
    this.settingsService = deps.settingsService;
    this.metricsService = deps.metricsService;
  }

  async search(query: AdminSearchQuery): Promise<AdminSearchResponse> {
    const term = `%${escapeLike(query.q.trim())}%`;
    const limit = query.limit;
    const [userRows, feedbackRows, auditRows] = await Promise.all([
      this.db
        .select({ id: users.id, email: users.email, nickname: users.nickname })
        .from(users)
        .where(or(ilike(users.email, term), ilike(users.nickname, term)))
        .limit(limit),
      this.db
        .select({
          id: feedbackEntries.id,
          content: feedbackEntries.content,
          status: feedbackEntries.status,
        })
        .from(feedbackEntries)
        .where(ilike(feedbackEntries.content, term))
        .orderBy(desc(feedbackEntries.createdAt))
        .limit(limit),
      this.db
        .select({
          id: adminAuditLogs.id,
          action: adminAuditLogs.action,
          actorEmail: adminAuditLogs.actorEmail,
          targetId: adminAuditLogs.targetId,
        })
        .from(adminAuditLogs)
        .where(
          or(
            ilike(adminAuditLogs.action, term),
            ilike(adminAuditLogs.actorEmail, term),
            ilike(adminAuditLogs.targetId, term),
          ),
        )
        .orderBy(desc(adminAuditLogs.createdAt))
        .limit(limit),
    ]);

    const items: AdminSearchItem[] = [
      ...userRows.map((row) => ({
        id: row.id,
        type: "user" as const,
        title: row.email,
        subtitle: row.nickname,
        target: "users" as const,
      })),
      ...feedbackRows.map((row) => ({
        id: row.id,
        type: "feedback" as const,
        title: row.content.slice(0, 80),
        subtitle: row.status,
        target: "feedback" as const,
      })),
      ...auditRows.map((row) => ({
        id: row.id,
        type: "audit" as const,
        title: row.action,
        subtitle: `${row.actorEmail} · ${row.targetId}`,
        target: "audit" as const,
      })),
    ];

    return { items: items.slice(0, limit) };
  }

  async listAuditLogs(query: AdminAuditLogsQuery): Promise<AdminAuditLogsListResponse> {
    const { limit, offset } = getPaginationOffset(query);
    const conditions: SQL[] = [];
    if (query.action) conditions.push(eq(adminAuditLogs.action, query.action));
    if (query.actorId) conditions.push(eq(adminAuditLogs.actorId, query.actorId));
    const actorEmail = query.actorEmail?.trim();
    if (actorEmail) {
      conditions.push(ilike(adminAuditLogs.actorEmail, `%${escapeLike(actorEmail)}%`));
    }
    if (query.targetType) conditions.push(eq(adminAuditLogs.targetType, query.targetType));
    if (query.targetId) conditions.push(eq(adminAuditLogs.targetId, query.targetId));
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await this.db
      .select({ total: count() })
      .from(adminAuditLogs)
      .where(whereClause);
    const rows = await this.db
      .select()
      .from(adminAuditLogs)
      .where(whereClause)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(limit)
      .offset(offset);

    const items: AdminAuditLogItem[] = rows.map(toAdminAuditLogItem);
    return buildPaginatedResult({
      items,
      total: Number(totalRow?.total ?? 0),
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async listFeedback(query: AdminFeedbackQuery): Promise<AdminFeedbackListResponse> {
    const { limit, offset } = getPaginationOffset(query);
    const conditions: SQL[] = [];
    if (query.status) conditions.push(eq(feedbackEntries.status, query.status));
    if (query.type) conditions.push(eq(feedbackEntries.type, query.type));
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await this.db
      .select({ total: count() })
      .from(feedbackEntries)
      .where(whereClause);
    const rows = await this.db
      .select({
        feedback: feedbackEntries,
        userEmail: users.email,
      })
      .from(feedbackEntries)
      .leftJoin(users, eq(feedbackEntries.userId, users.id))
      .where(whereClause)
      .orderBy(desc(feedbackEntries.createdAt))
      .limit(limit)
      .offset(offset);

    const items: FeedbackItem[] = rows.map(({ feedback, userEmail }) => ({
      id: feedback.id,
      userId: feedback.userId,
      userEmail,
      type: feedback.type,
      content: feedback.content,
      status: feedback.status,
      adminNote: feedback.adminNote,
      createdAt: feedback.createdAt.toISOString(),
      resolvedAt: feedback.resolvedAt?.toISOString() ?? null,
      resolvedBy: feedback.resolvedBy,
    }));
    return buildPaginatedResult({
      items,
      total: Number(totalRow?.total ?? 0),
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async updateFeedback(
    actorId: string,
    feedbackId: string,
    input: AdminUpdateFeedbackInput,
    audit: AdminAuditContext,
  ): Promise<void> {
    const actorEmail = await this.getActorEmail(actorId);
    await this.db.transaction(async (tx) => {
      const [target] = await tx
        .select({ id: feedbackEntries.id, status: feedbackEntries.status })
        .from(feedbackEntries)
        .where(eq(feedbackEntries.id, feedbackId))
        .limit(1);
      if (!target) throw new AppError(404, "FEEDBACK_NOT_FOUND", "Feedback does not exist");
      const resolved = input.status === "RESOLVED";
      await tx
        .update(feedbackEntries)
        .set({
          status: input.status,
          adminNote: input.adminNote !== undefined ? input.adminNote : undefined,
          resolvedAt: resolved ? new Date() : null,
          resolvedBy: resolved ? actorId : null,
        })
        .where(eq(feedbackEntries.id, feedbackId));
      await recordAdminAudit(
        tx,
        { ...audit, actorId },
        {
          actorEmail,
          action: "FEEDBACK_UPDATED",
          targetType: "feedback",
          targetId: feedbackId,
          metadata: { from: target.status, to: input.status },
        },
      );
    });
  }

  async getSettings(): Promise<AdminSystemSettings> {
    return this.settingsService.get();
  }

  async updateSettings(
    actorId: string,
    input: AdminSystemSettings,
    audit: AdminAuditContext,
  ): Promise<AdminSystemSettings> {
    const actorEmail = await this.getActorEmail(actorId);
    const before = await this.settingsService.get();
    const after = await this.settingsService.update(actorId, input);
    await recordAdminAudit(
      this.db,
      { ...audit, actorId },
      {
        actorEmail,
        action: "SYSTEM_SETTINGS_UPDATED",
        targetType: "settings",
        targetId: "system",
        metadata: { from: before, to: after },
      },
    );
    return after;
  }

  async listPaymentEvents(query: AdminPaymentEventsQuery): Promise<AdminPaymentEventsListResponse> {
    const { limit, offset } = getPaginationOffset(query);
    const conditions: SQL[] = [];
    if (query.provider) conditions.push(eq(paymentEvents.provider, query.provider));
    const eventType = query.eventType?.trim();
    if (eventType) {
      conditions.push(ilike(paymentEvents.eventType, `%${escapeLike(eventType)}%`));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await this.db
      .select({ total: count() })
      .from(paymentEvents)
      .where(whereClause);

    // 支付审计纯只读，按处理时间倒序展示最新事件
    const rows = await this.db
      .select({
        id: paymentEvents.id,
        provider: paymentEvents.provider,
        providerEventId: paymentEvents.providerEventId,
        eventType: paymentEvents.eventType,
        processedAt: paymentEvents.processedAt,
        payload: paymentEvents.payload,
      })
      .from(paymentEvents)
      .where(whereClause)
      .orderBy(desc(paymentEvents.processedAt))
      .limit(limit)
      .offset(offset);

    const items: AdminPaymentEventItem[] = rows.map((row) => {
      const payload = toPayloadRecord(row.payload);
      const summary = readPaymentSummary(payload);
      return {
        id: row.id,
        provider: row.provider,
        providerEventId: row.providerEventId,
        eventType: row.eventType,
        processedAt: row.processedAt.toISOString(),
        payload: redactSensitiveRecord(payload, { maxStringLength: 4000 }),
        ...summary,
      };
    });

    return buildPaginatedResult({
      items,
      total: Number(totalRow?.total ?? 0),
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async listQueues(): Promise<AdminQueueListResponse> {
    return { items: await this.queueInspector.listQueues() };
  }

  async getQueueSnapshot(queueName: string): Promise<AdminQueueSnapshot> {
    return this.queueInspector.getSnapshot(queueName);
  }

  async getQueueJob(queueName: string, jobId: string): Promise<AdminQueueJobDetail> {
    const job = await this.queueInspector.getJob(queueName, jobId);
    if (!job) throw new AppError(404, "QUEUE_JOB_NOT_FOUND", "Target queue job does not exist");
    return job;
  }

  async retryQueueJob(
    queueName: string,
    jobId: string,
    actorId?: string,
    audit?: AdminAuditContext,
  ): Promise<AdminQueueRetryResponse> {
    const retried = await this.queueInspector.retry(queueName, jobId);
    if (!retried) {
      throw new AppError(404, "QUEUE_JOB_NOT_FOUND", "Target queue job does not exist");
    }
    if (actorId && audit) {
      await this.auditQueueAction(actorId, audit, "QUEUE_JOB_RETRIED", queueName, jobId);
    }
    return { ok: true, jobId };
  }

  async retryAllFailedJobs(
    queueName: string,
    actorId?: string,
    audit?: AdminAuditContext,
  ): Promise<AdminQueueBulkRetryResponse> {
    const retried = await this.queueInspector.retryAllFailed(queueName);
    if (actorId && audit) {
      await this.auditQueueAction(actorId, audit, "QUEUE_BULK_RETRIED", queueName, queueName, {
        retried,
      });
    }
    return { ok: true, retried };
  }

  async pauseQueue(queueName: string, actorId?: string, audit?: AdminAuditContext): Promise<void> {
    await this.queueInspector.pause(queueName);
    if (actorId && audit) {
      await this.auditQueueAction(actorId, audit, "QUEUE_PAUSED", queueName, queueName);
    }
  }

  async resumeQueue(queueName: string, actorId?: string, audit?: AdminAuditContext): Promise<void> {
    await this.queueInspector.resume(queueName);
    if (actorId && audit) {
      await this.auditQueueAction(actorId, audit, "QUEUE_RESUMED", queueName, queueName);
    }
  }

  async getMetrics(query: AdminMetricsQuery): Promise<AdminMetricsResponse> {
    return this.metricsService.getMetrics(query);
  }

  async exportMetrics(query: AdminMetricsQuery): Promise<{ filename: string; body: string }> {
    return this.metricsService.exportCsv(query);
  }

  async listAuthEvents(query: AdminAuthEventsQuery): Promise<AdminAuthEventsListResponse> {
    const { limit, offset } = getPaginationOffset(query);
    const conditions: SQL[] = [];
    if (query.userId) conditions.push(eq(authEvents.userId, query.userId));
    if (query.result) conditions.push(eq(authEvents.result, query.result));
    if (query.reason) conditions.push(eq(authEvents.reason, query.reason));
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [totalRow] = await this.db.select({ total: count() }).from(authEvents).where(whereClause);
    const rows = await this.db
      .select()
      .from(authEvents)
      .where(whereClause)
      .orderBy(desc(authEvents.createdAt))
      .limit(limit)
      .offset(offset);
    return buildPaginatedResult({
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        emailHash: row.emailHash,
        result: row.result,
        reason: row.reason,
        ip: row.ip,
        userAgent: row.userAgent,
        createdAt: row.createdAt.toISOString(),
      })),
      total: Number(totalRow?.total ?? 0),
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  protected async getActorEmail(actorId: string): Promise<string> {
    const [actor] = await this.db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, actorId))
      .limit(1);
    if (!actor) throw new AppError(403, "FORBIDDEN", "Admin account not found");
    return actor.email;
  }

  private async auditQueueAction(
    actorId: string,
    audit: AdminAuditContext,
    action: string,
    queueName: string,
    targetId: string,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    const actorEmail = await this.getActorEmail(actorId);
    await recordAdminAudit(
      this.db,
      { ...audit, actorId },
      {
        actorEmail,
        action,
        targetType: "queue",
        targetId: `${queueName}:${targetId}`,
        metadata: { queue: queueName, ...metadata },
      },
    );
  }
}
