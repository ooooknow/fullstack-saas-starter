import type {
  AdminAuditLogItem,
  AdminQuotaOverrides,
  AdminSubscriptionStatus,
  AdminUserItem,
  PlanTier,
} from "@app/contract";
import { type adminAuditLogs, users } from "../../db/schema.js";

/** 管理端用户投影：只显式选取非敏感列，passwordHash 永不出库 */
export const adminUserProjection = {
  id: users.id,
  email: users.email,
  nickname: users.nickname,
  role: users.role,
  status: users.status,
  planTier: users.planTier,
  quotaOverrides: users.quotaOverrides,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

export interface AdminUserRow {
  id: string;
  email: string;
  nickname: string;
  role: AdminUserItem["role"];
  status: AdminUserItem["status"];
  planTier: PlanTier;
  quotaOverrides: AdminQuotaOverrides | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}

/** jsonb 载荷可能是数组/标量，Admin 契约要求对象，非对象一律降级为空对象 */
export function toPayloadRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

/** 从 Stripe 事件 payload 的 data.object 中提取运营摘要字段（缺失时降级为 null） */
export function readPaymentSummary(payload: Record<string, unknown>): {
  customerId: string | null;
  amountTotal: number | null;
  currency: string | null;
} {
  const data = payload.data;
  const object =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>).object
      : undefined;
  const record =
    object && typeof object === "object" && !Array.isArray(object)
      ? (object as Record<string, unknown>)
      : {};
  return {
    customerId: typeof record.customer === "string" ? record.customer : null,
    amountTotal: typeof record.amount_total === "number" ? record.amount_total : null,
    currency: typeof record.currency === "string" ? record.currency : null,
  };
}

export function toAdminUserItem(
  row: AdminUserRow,
  subscriptionStatus: AdminSubscriptionStatus | null,
): AdminUserItem {
  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    role: row.role,
    status: row.status,
    planTier: row.planTier,
    subscriptionStatus,
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toAdminAuditLogItem(row: typeof adminAuditLogs.$inferSelect): AdminAuditLogItem {
  return {
    id: row.id,
    actorId: row.actorId,
    actorEmail: row.actorEmail,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    metadata: row.metadata,
    requestId: row.requestId,
    ip: row.ip,
    userAgent: row.userAgent,
    createdAt: row.createdAt.toISOString(),
  };
}
