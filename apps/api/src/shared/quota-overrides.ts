import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client.js";
import { users } from "../db/schema.js";

export type QuotaOverrides = Record<string, number | null>;

export interface QuotaOverridesProvider {
  getOverrides(userId: string): Promise<QuotaOverrides | null>;
}

/** 从 users.quotaOverrides 读取管理员按用户配置的配额上限 */
export function createDrizzleQuotaOverridesProvider(db: AppDatabase): QuotaOverridesProvider {
  return {
    async getOverrides(userId: string): Promise<QuotaOverrides | null> {
      const [row] = await db
        .select({ overrides: users.quotaOverrides })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return row?.overrides ?? null;
    },
  };
}
