import { createHash } from "node:crypto";
import { nanoid } from "nanoid";
import type { AppDatabase } from "../../db/client.js";
import { authEvents } from "../../db/schema.js";

export function hashEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export interface AuthEventInput {
  userId?: string | null;
  email?: string | null;
  result: "SUCCESS" | "FAILURE";
  reason?: string;
  ip?: string;
  userAgent?: string;
}

/** 认证事件尽力写入：审计失败不得阻断正常登录/刷新流程 */
export async function recordAuthEvent(db: AppDatabase, input: AuthEventInput): Promise<void> {
  try {
    await db.insert(authEvents).values({
      id: `aev_${nanoid(20)}`,
      userId: input.userId ?? null,
      emailHash: input.email ? hashEmail(input.email) : null,
      result: input.result,
      reason: input.reason ?? null,
      ip: input.ip?.slice(0, 64) ?? null,
      userAgent: input.userAgent?.slice(0, 512) ?? null,
    });
  } catch (error) {
    console.error("[auth-event] write failed", {
      result: input.result,
      reason: input.reason,
      error: error instanceof Error ? error.message : "unknown",
    });
  }
}
