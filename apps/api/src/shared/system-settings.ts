import type { AdminSystemSettings } from "@app/contract";
import { inArray } from "drizzle-orm";
import type { AppDatabase } from "../db/client.js";
import { systemSettings } from "../db/schema.js";

export const DEFAULT_SYSTEM_SETTINGS: AdminSystemSettings = {
  registrationEnabled: true,
  feedbackEnabled: true,
  maintenanceMode: false,
  announcement: "",
};

const SETTING_KEYS = {
  registrationEnabled: "registration_enabled",
  feedbackEnabled: "feedback_enabled",
  maintenanceMode: "maintenance_mode",
  announcement: "announcement",
} as const;

/** 系统设置：白名单 key + 15s 进程内缓存；绝不读取/写入密钥类配置 */
export class SystemSettingsService {
  private cache: { value: AdminSystemSettings; expiresAt: number } | null = null;

  constructor(
    private readonly db: AppDatabase,
    private readonly cacheTtlMs = 15_000,
  ) {}

  async get(): Promise<AdminSystemSettings> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;
    const rows = await this.db
      .select({ key: systemSettings.key, value: systemSettings.value })
      .from(systemSettings)
      .where(inArray(systemSettings.key, Object.values(SETTING_KEYS)));
    const value = { ...DEFAULT_SYSTEM_SETTINGS };
    for (const row of rows) {
      if (row.key === SETTING_KEYS.registrationEnabled && typeof row.value === "boolean") {
        value.registrationEnabled = row.value;
      } else if (row.key === SETTING_KEYS.feedbackEnabled && typeof row.value === "boolean") {
        value.feedbackEnabled = row.value;
      } else if (row.key === SETTING_KEYS.maintenanceMode && typeof row.value === "boolean") {
        value.maintenanceMode = row.value;
      } else if (row.key === SETTING_KEYS.announcement && typeof row.value === "string") {
        value.announcement = row.value.slice(0, 500);
      }
    }
    this.cache = { value, expiresAt: Date.now() + this.cacheTtlMs };
    return value;
  }

  async update(actorId: string, input: AdminSystemSettings): Promise<AdminSystemSettings> {
    const entries: Array<[string, unknown]> = [
      [SETTING_KEYS.registrationEnabled, input.registrationEnabled],
      [SETTING_KEYS.feedbackEnabled, input.feedbackEnabled],
      [SETTING_KEYS.maintenanceMode, input.maintenanceMode],
      [SETTING_KEYS.announcement, input.announcement.slice(0, 500)],
    ];
    await this.db.transaction(async (tx) => {
      for (const [key, value] of entries) {
        await tx
          .insert(systemSettings)
          .values({ key, value, updatedBy: actorId, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: systemSettings.key,
            set: { value, updatedBy: actorId, updatedAt: new Date() },
          });
      }
    });
    this.cache = null;
    return this.get();
  }
}
