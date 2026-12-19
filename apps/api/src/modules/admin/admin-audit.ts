import { nanoid } from "nanoid";
import type { AppDatabase } from "../../db/client.js";
import { adminAuditLogs } from "../../db/schema.js";
import { redactSensitiveRecord } from "../../shared/redaction.js";

type AuditDbLike = Pick<AppDatabase, "insert">;

export interface AdminAuditContext {
  actorId: string;
  requestId?: string;
  ip?: string;
  userAgent?: string;
}

export interface AdminAuditInput {
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}

/** 审计写入与业务写操作共享同一事务连接时，可保证「改成功即审计成功」 */
export async function recordAdminAudit(
  db: AuditDbLike,
  context: AdminAuditContext,
  input: AdminAuditInput,
): Promise<void> {
  await db.insert(adminAuditLogs).values({
    id: `aud_${nanoid(20)}`,
    actorId: context.actorId,
    actorEmail: input.actorEmail,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    metadata: redactSensitiveRecord(input.metadata ?? {}, { maxStringLength: 2000 }),
    requestId: context.requestId?.slice(0, 64) ?? null,
    ip: context.ip?.slice(0, 64) ?? null,
    userAgent: context.userAgent?.slice(0, 512) ?? null,
  });
}
