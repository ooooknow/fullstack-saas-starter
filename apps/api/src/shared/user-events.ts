import { nanoid } from "nanoid";
import type { AppDatabase } from "../db/client.js";
import { userEvents } from "../db/schema.js";

/** 产品事件类型由各产品自行定义，核心只约定写入契约 */
export type UserEventType = string;

/** 产品事件尽力写入：埋点失败不得影响业务主流程 */
export async function recordUserEvent(
  db: AppDatabase,
  input: { userId: string; type: UserEventType; metadata?: Record<string, unknown> },
): Promise<void> {
  try {
    await db.insert(userEvents).values({
      id: `uev_${nanoid(20)}`,
      userId: input.userId,
      type: input.type,
      metadata: input.metadata ?? {},
    });
  } catch (error) {
    console.error("[user-event] write failed", {
      type: input.type,
      error: error instanceof Error ? error.message : "unknown",
    });
  }
}
