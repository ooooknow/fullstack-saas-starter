import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import { users } from "../../db/schema.js";
import type { EmailProvider } from "../../shared/email/email.provider.js";
import { AppError } from "../../shared/errors.js";
import type { PasswordResetStore } from "./password-reset.store.js";
import type { SessionVersionStore } from "./session-version.store.js";

/**
 * 忘记密码：请求阶段永久 202（防账号枚举），重置阶段单次 token + 会话版本自增
 * 使所有旧 Refresh Token 立即失效。
 */
export class PasswordResetService {
  constructor(
    private readonly db: AppDatabase,
    private readonly store: PasswordResetStore,
    private readonly sessionVersion: SessionVersionStore,
    private readonly emailProvider: EmailProvider | null,
    private readonly webOrigin: string,
    private readonly ttlSeconds: number,
  ) {}

  get emailConfigured(): boolean {
    return this.emailProvider !== null;
  }

  async request(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const [user] = await this.db.select().from(users).where(eq(users.email, normalized)).limit(1);
    // 账号不存在 / OAuth-only 账号 / 演示账号统一静默返回，调用方始终得到相同响应
    if (!user?.passwordHash) return;

    // 账号级冷却：同一账号 60s 内重复请求直接静默丢弃，避免邮件轰炸与 token 刷写
    if (!(await this.store.acquireCooldown(user.id, 60))) return;

    const { token } = await this.store.create(user.id, this.ttlSeconds);
    const resetUrl = `${this.webOrigin.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
    try {
      await this.emailProvider?.sendPasswordReset({ to: user.email, resetUrl });
    } catch {
      // 邮件通道故障不回传调用方，避免通过响应差异枚举账号；仅记录脱敏日志
      console.error("[password-reset] email delivery failed", { userId: user.id });
    }
  }

  async reset(token: string, newPassword: string): Promise<void> {
    const userId = await this.store.consume(token);
    if (!userId) {
      throw new AppError(400, "INVALID_RESET_TOKEN", "Reset token is invalid or expired");
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    // 先提升会话版本再改密：即使后续 DB 更新失败，也优先保证旧会话不可继续使用
    await this.sessionVersion.bump(userId);
    const [updated] = await this.db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    if (!updated) {
      throw new AppError(400, "INVALID_RESET_TOKEN", "Reset token is invalid or expired");
    }
  }
}
