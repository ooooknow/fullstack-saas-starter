import type {
  AdminAuditLogsListResponse,
  AdminAuditLogsQuery,
  AdminAuthEventsListResponse,
  AdminAuthEventsQuery,
  AdminFeedbackListResponse,
  AdminFeedbackQuery,
  AdminMetricsQuery,
  AdminMetricsResponse,
  AdminOverviewResponse,
  AdminPaymentEventsListResponse,
  AdminPaymentEventsQuery,
  AdminQueueBulkRetryResponse,
  AdminQueueJobDetail,
  AdminQueueListResponse,
  AdminQueueRetryResponse,
  AdminQueueSnapshot,
  AdminQuotaOverrides,
  AdminSearchQuery,
  AdminSearchResponse,
  AdminSubscriptionStatus,
  AdminSystemSettings,
  AdminUpdateFeedbackInput,
  AdminUserDetail,
  AdminUserItem,
  AdminUsersListResponse,
  AdminUsersQuery,
  PlanTier,
  UserRole,
  UserStatus,
} from "@app/contract";
import { and, count, desc, eq, ilike, inArray, ne, type SQL, sql } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import { adminAuditLogs, paymentEvents, subscriptions, users } from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";
import { buildPaginatedResult, escapeLike, getPaginationOffset } from "../../shared/pagination.js";
import type { SystemSettingsService } from "../../shared/system-settings.js";
import type { PasswordResetService } from "../auth/password-reset.service.js";
import type { SessionVersionStore } from "../auth/session-version.store.js";
import { assertCanChangeRole, assertCanChangeStatus } from "./admin.guard.js";
import type { AdminMetricsService } from "./admin.metrics.js";
import { AdminOperationsService } from "./admin.operations.service.js";
import {
  adminUserProjection,
  toAdminAuditLogItem,
  toAdminUserItem,
} from "./admin.service.shared.js";
import { type AdminAuditContext, recordAdminAudit } from "./admin-audit.js";
import type { QueueInspector } from "./queue-inspector.js";

/**
 * Admin 服务对路由暴露的能力（接口化便于单测注入 stub，无需连接真实数据库）。
 */
export interface AdminServiceApi {
  getOverview(): Promise<AdminOverviewResponse>;
  search(query: AdminSearchQuery): Promise<AdminSearchResponse>;
  listUsers(query: AdminUsersQuery): Promise<AdminUsersListResponse>;
  updateUserPlan(
    actorId: string,
    userId: string,
    planTier: PlanTier,
    audit: AdminAuditContext,
  ): Promise<AdminUserItem>;
  updateUserRole(
    actorId: string,
    userId: string,
    role: UserRole,
    audit: AdminAuditContext,
  ): Promise<AdminUserItem>;
  updateUserStatus(
    actorId: string,
    userId: string,
    status: UserStatus,
    audit: AdminAuditContext,
  ): Promise<AdminUserItem>;
  forceLogout(actorId: string, userId: string, audit: AdminAuditContext): Promise<void>;
  listAuditLogs(query: AdminAuditLogsQuery): Promise<AdminAuditLogsListResponse>;
  getUserDetail(userId: string): Promise<AdminUserDetail>;
  updateUserQuota(
    actorId: string,
    userId: string,
    quotas: AdminQuotaOverrides,
    audit: AdminAuditContext,
  ): Promise<AdminUserDetail>;
  sendPasswordReset(actorId: string, userId: string, audit: AdminAuditContext): Promise<void>;
  listFeedback(query: AdminFeedbackQuery): Promise<AdminFeedbackListResponse>;
  updateFeedback(
    actorId: string,
    feedbackId: string,
    input: AdminUpdateFeedbackInput,
    audit: AdminAuditContext,
  ): Promise<void>;
  getSettings(): Promise<AdminSystemSettings>;
  updateSettings(
    actorId: string,
    input: AdminSystemSettings,
    audit: AdminAuditContext,
  ): Promise<AdminSystemSettings>;
  listPaymentEvents(query: AdminPaymentEventsQuery): Promise<AdminPaymentEventsListResponse>;
  listQueues(): Promise<AdminQueueListResponse>;
  getQueueSnapshot(queueName: string): Promise<AdminQueueSnapshot>;
  getQueueJob(queueName: string, jobId: string): Promise<AdminQueueJobDetail>;
  retryQueueJob(
    queueName: string,
    jobId: string,
    actorId?: string,
    audit?: AdminAuditContext,
  ): Promise<AdminQueueRetryResponse>;
  retryAllFailedJobs(
    queueName: string,
    actorId?: string,
    audit?: AdminAuditContext,
  ): Promise<AdminQueueBulkRetryResponse>;
  pauseQueue(queueName: string, actorId?: string, audit?: AdminAuditContext): Promise<void>;
  resumeQueue(queueName: string, actorId?: string, audit?: AdminAuditContext): Promise<void>;
  getMetrics(query: AdminMetricsQuery): Promise<AdminMetricsResponse>;
  exportMetrics(query: AdminMetricsQuery): Promise<{ filename: string; body: string }>;
  listAuthEvents(query: AdminAuthEventsQuery): Promise<AdminAuthEventsListResponse>;
}

/** 产品领域扩展端口：核心 Admin 不直接依赖业务表 */
export interface AdminDomainPort {
  getUserUsageCounts?(userId: string): Promise<Record<string, number>>;
  getOverviewDomain?(): Promise<Record<string, unknown>>;
}

export class AdminService extends AdminOperationsService implements AdminServiceApi {
  private readonly sessionVersion: SessionVersionStore;
  private readonly passwordResetService: PasswordResetService;

  constructor(deps: {
    db: AppDatabase;
    queueInspector: QueueInspector;
    sessionVersion: SessionVersionStore;
    passwordResetService: PasswordResetService;
    settingsService: SystemSettingsService;
    metricsService: AdminMetricsService;
    domain?: AdminDomainPort;
  }) {
    super({
      db: deps.db,
      queueInspector: deps.queueInspector,
      settingsService: deps.settingsService,
      metricsService: deps.metricsService,
    });
    this.sessionVersion = deps.sessionVersion;
    this.passwordResetService = deps.passwordResetService;
    this.domain = deps.domain;
  }

  private readonly domain?: AdminDomainPort;

  async getOverview(): Promise<AdminOverviewResponse> {
    const notDeleted = ne(users.status, "DELETED");
    const [
      userTotals,
      activeTotals,
      disabledTotals,
      adminTotals,
      proTotals,
      paymentTotals,
      queueSnapshot,
    ] = await Promise.all([
      this.db.select({ total: count() }).from(users).where(notDeleted),
      this.db
        .select({ total: count() })
        .from(users)
        .where(and(notDeleted, eq(users.status, "ACTIVE"))),
      this.db
        .select({ total: count() })
        .from(users)
        .where(and(notDeleted, eq(users.status, "DISABLED"))),
      this.db
        .select({ total: count() })
        .from(users)
        .where(and(notDeleted, eq(users.role, "ADMIN"), eq(users.status, "ACTIVE"))),
      this.db
        .select({ total: count() })
        .from(users)
        .where(and(notDeleted, eq(users.planTier, "PRO"))),
      this.db.select({ total: count() }).from(paymentEvents),
      this.queueInspector.listQueues(),
    ]);

    return {
      totals: {
        users: Number(userTotals[0]?.total ?? 0),
        activeUsers: Number(activeTotals[0]?.total ?? 0),
        disabledUsers: Number(disabledTotals[0]?.total ?? 0),
        admins: Number(adminTotals[0]?.total ?? 0),
        proUsers: Number(proTotals[0]?.total ?? 0),
        paymentEvents: Number(paymentTotals[0]?.total ?? 0),
        failedJobs: queueSnapshot.reduce((sum, queue) => sum + queue.failed, 0),
      },
      domain: await this.domain?.getOverviewDomain?.(),
      generatedAt: new Date().toISOString(),
    };
  }

  async listUsers(query: AdminUsersQuery): Promise<AdminUsersListResponse> {
    const { limit, offset } = getPaginationOffset(query);

    const conditions: SQL[] = [];
    const search = query.search?.trim();
    if (search) {
      // 参数化 ilike：仅做包含匹配，不做任何字符串拼接
      conditions.push(ilike(users.email, `%${escapeLike(search)}%`));
    }
    if (query.planTier) {
      conditions.push(eq(users.planTier, query.planTier));
    }
    if (query.role) {
      conditions.push(eq(users.role, query.role));
    }
    if (query.status) {
      conditions.push(eq(users.status, query.status));
    } else {
      conditions.push(ne(users.status, "DELETED"));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await this.db.select({ total: count() }).from(users).where(whereClause);

    const rows = await this.db
      .select(adminUserProjection)
      .from(users)
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const statusByUser = await this.getLatestSubscriptionStatuses(rows.map((row) => row.id));

    return buildPaginatedResult({
      items: rows.map((row) => toAdminUserItem(row, statusByUser.get(row.id) ?? null)),
      total: Number(totalRow?.total ?? 0),
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async updateUserPlan(
    actorId: string,
    userId: string,
    planTier: PlanTier,
    audit: AdminAuditContext,
  ): Promise<AdminUserItem> {
    const actorEmail = await this.getActorEmail(actorId);
    const updated = await this.db.transaction(async (tx) => {
      const [target] = await tx
        .select({ id: users.id, planTier: users.planTier, status: users.status })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!target || target.status === "DELETED") {
        throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
      }
      const [row] = await tx
        .update(users)
        .set({ planTier, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning(adminUserProjection);
      await recordAdminAudit(
        tx,
        { ...audit, actorId },
        {
          actorEmail,
          action: "USER_PLAN_CHANGED",
          targetType: "user",
          targetId: userId,
          metadata: { from: target.planTier, to: planTier },
        },
      );
      return row;
    });
    if (!updated) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
    await this.sessionVersion.bump(userId);
    const statusByUser = await this.getLatestSubscriptionStatuses([updated.id]);
    return toAdminUserItem(updated, statusByUser.get(updated.id) ?? null);
  }

  async updateUserRole(
    actorId: string,
    userId: string,
    role: UserRole,
    audit: AdminAuditContext,
  ): Promise<AdminUserItem> {
    const actorEmail = await this.getActorEmail(actorId);
    const updated = await this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('app:admin-governance'))`);
      const [target] = await tx
        .select({ id: users.id, role: users.role, status: users.status })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!target || target.status === "DELETED") {
        throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
      }
      const activeAdminCount =
        target.role === "ADMIN" && role === "USER"
          ? await this.countActiveAdmins(tx)
          : Number.MAX_SAFE_INTEGER;
      assertCanChangeRole({ actorId, target, nextRole: role, activeAdminCount });
      const [row] = await tx
        .update(users)
        .set({ role, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning(adminUserProjection);
      await recordAdminAudit(
        tx,
        { ...audit, actorId },
        {
          actorEmail,
          action: "USER_ROLE_CHANGED",
          targetType: "user",
          targetId: userId,
          metadata: { from: target.role, to: role },
        },
      );
      return row;
    });
    if (!updated) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
    await this.sessionVersion.bump(userId);
    const statusByUser = await this.getLatestSubscriptionStatuses([updated.id]);
    return toAdminUserItem(updated, statusByUser.get(updated.id) ?? null);
  }

  async updateUserStatus(
    actorId: string,
    userId: string,
    status: UserStatus,
    audit: AdminAuditContext,
  ): Promise<AdminUserItem> {
    const actorEmail = await this.getActorEmail(actorId);
    const updated = await this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('app:admin-governance'))`);
      const [target] = await tx
        .select({ id: users.id, role: users.role, status: users.status })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!target) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
      const activeAdminCount =
        target.role === "ADMIN" && status !== "ACTIVE"
          ? await this.countActiveAdmins(tx)
          : Number.MAX_SAFE_INTEGER;
      assertCanChangeStatus({ actorId, target, nextStatus: status, activeAdminCount });
      const now = new Date();
      const [row] = await tx
        .update(users)
        .set({
          status,
          disabledAt: status === "DISABLED" ? now : null,
          deletedAt: status === "DELETED" ? now : null,
          updatedAt: now,
        })
        .where(eq(users.id, userId))
        .returning(adminUserProjection);
      await recordAdminAudit(
        tx,
        { ...audit, actorId },
        {
          actorEmail,
          action: "USER_STATUS_CHANGED",
          targetType: "user",
          targetId: userId,
          metadata: { from: target.status, to: status },
        },
      );
      return row;
    });
    if (!updated) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
    await this.sessionVersion.bump(userId);
    const statusByUser = await this.getLatestSubscriptionStatuses([updated.id]);
    return toAdminUserItem(updated, statusByUser.get(updated.id) ?? null);
  }

  async forceLogout(actorId: string, userId: string, audit: AdminAuditContext): Promise<void> {
    const actorEmail = await this.getActorEmail(actorId);
    const [target] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
    await this.sessionVersion.bump(userId);
    await recordAdminAudit(
      this.db,
      { ...audit, actorId },
      {
        actorEmail,
        action: "USER_FORCE_LOGOUT",
        targetType: "user",
        targetId: userId,
        metadata: {},
      },
    );
  }

  async getUserDetail(userId: string): Promise<AdminUserDetail> {
    const [row] = await this.db
      .select(adminUserProjection)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!row) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");

    const [counts, statusByUser, auditRows] = await Promise.all([
      this.domain?.getUserUsageCounts?.(userId) ?? Promise.resolve({}),
      this.getLatestSubscriptionStatuses([userId]),
      this.db
        .select()
        .from(adminAuditLogs)
        .where(and(eq(adminAuditLogs.targetType, "user"), eq(adminAuditLogs.targetId, userId)))
        .orderBy(desc(adminAuditLogs.createdAt))
        .limit(10),
    ]);

    return {
      ...toAdminUserItem(row, statusByUser.get(userId) ?? null),
      quotaOverrides: row.quotaOverrides ?? {},
      counts,
      recentAudit: auditRows.map(toAdminAuditLogItem),
    };
  }

  async updateUserQuota(
    actorId: string,
    userId: string,
    quotas: AdminQuotaOverrides,
    audit: AdminAuditContext,
  ): Promise<AdminUserDetail> {
    const actorEmail = await this.getActorEmail(actorId);
    await this.db.transaction(async (tx) => {
      const [target] = await tx
        .select({ id: users.id, overrides: users.quotaOverrides })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!target) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
      await tx
        .update(users)
        .set({ quotaOverrides: quotas, updatedAt: new Date() })
        .where(eq(users.id, userId));
      await recordAdminAudit(
        tx,
        { ...audit, actorId },
        {
          actorEmail,
          action: "USER_QUOTA_CHANGED",
          targetType: "user",
          targetId: userId,
          metadata: { from: target.overrides ?? {}, to: quotas },
        },
      );
    });
    return this.getUserDetail(userId);
  }

  async sendPasswordReset(
    actorId: string,
    userId: string,
    audit: AdminAuditContext,
  ): Promise<void> {
    if (!this.passwordResetService.emailConfigured) {
      throw new AppError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Password reset email is not configured on this deployment",
      );
    }
    const actorEmail = await this.getActorEmail(actorId);
    const [target] = await this.db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Target user does not exist");
    await this.passwordResetService.request(target.email);
    await recordAdminAudit(
      this.db,
      { ...audit, actorId },
      {
        actorEmail,
        action: "USER_PASSWORD_RESET_TRIGGERED",
        targetType: "user",
        targetId: userId,
        metadata: {},
      },
    );
  }

  private async countActiveAdmins(db: Pick<AppDatabase, "select">): Promise<number> {
    const [row] = await db
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.role, "ADMIN"), eq(users.status, "ACTIVE")));
    return Number(row?.total ?? 0);
  }

  /**
   * 批量取「最近订阅状态」：按 updatedAt 倒序扫描，每个用户只保留第一条。
   */
  private async getLatestSubscriptionStatuses(
    userIds: readonly string[],
  ): Promise<Map<string, AdminSubscriptionStatus>> {
    const statusByUser = new Map<string, AdminSubscriptionStatus>();
    if (userIds.length === 0) return statusByUser;

    const rows = await this.db
      .selectDistinctOn([subscriptions.userId], {
        userId: subscriptions.userId,
        status: subscriptions.status,
      })
      .from(subscriptions)
      .where(inArray(subscriptions.userId, userIds))
      .orderBy(subscriptions.userId, desc(subscriptions.updatedAt));

    for (const row of rows) {
      statusByUser.set(row.userId, row.status);
    }
    return statusByUser;
  }
}
