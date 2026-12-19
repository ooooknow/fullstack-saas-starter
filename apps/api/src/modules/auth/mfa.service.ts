import type { MfaSetupResponse, MfaStatusResponse } from "@app/contract";
import { eq } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { generateSecret, generateURI, verify } from "otplib";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import { users } from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";
import { recordAuthEvent } from "./auth-events.js";
import { createMfaCrypto, hashRecoveryCode, normalizeRecoveryCode } from "./mfa.crypto.js";
import type { MfaRecentStore } from "./mfa.recent.store.js";
import type { SessionVersionStore } from "./session-version.store.js";

const recoveryCodeAlphabet = customAlphabet("0123456789ABCDEFGHJKLMNPQRSTUVWXYZ", 10);

export class MfaService {
  private readonly crypto: ReturnType<typeof createMfaCrypto>;

  constructor(
    private readonly db: AppDatabase,
    private readonly recentStore: MfaRecentStore,
    private readonly env: AppEnv,
    private readonly sessionVersion: SessionVersionStore,
  ) {
    this.crypto = createMfaCrypto(env);
  }

  async getStatus(userId: string): Promise<MfaStatusResponse> {
    const user = await this.loadUser(userId);
    return {
      enabled: Boolean(user.mfaEnabledAt),
      enabledAt: user.mfaEnabledAt?.toISOString() ?? null,
      recentlyVerified: await this.recentStore.isRecent(userId),
    };
  }

  async isEnabled(userId: string): Promise<boolean> {
    const user = await this.loadUser(userId);
    return Boolean(user.mfaEnabledAt);
  }

  async isRecentlyVerified(userId: string): Promise<boolean> {
    return this.recentStore.isRecent(userId);
  }

  async setup(userId: string): Promise<MfaSetupResponse> {
    const user = await this.loadUser(userId);
    if (user.mfaEnabledAt) {
      throw new AppError(409, "MFA_ALREADY_ENABLED", "MFA is already enabled");
    }
    const secret = generateSecret();
    await this.db
      .update(users)
      .set({
        mfaSecretCiphertext: this.crypto.encrypt(secret),
        mfaEnabledAt: null,
        mfaRecoveryCodeHashes: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    return {
      secret,
      otpauthUrl: generateURI({
        issuer: this.env.MFA_ISSUER,
        label: user.email,
        secret,
      }),
    };
  }

  async verify(
    userId: string,
    code: string,
  ): Promise<{ recoveryCodes?: string[]; recentUntil: string }> {
    const user = await this.loadUser(userId);
    const result = await this.verifyCode(user, code);
    if (!result.valid) {
      await recordAuthEvent(this.db, {
        userId,
        result: "FAILURE",
        reason: "INVALID_MFA_CODE",
      });
      throw new AppError(401, "INVALID_MFA_CODE", "Invalid or expired MFA code");
    }
    let recoveryCodes: string[] | undefined;
    if (!user.mfaEnabledAt) {
      recoveryCodes = Array.from({ length: 10 }, () => recoveryCodeAlphabet());
      await this.db
        .update(users)
        .set({
          mfaEnabledAt: new Date(),
          mfaRecoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
      await this.sessionVersion.bump(userId);
      await recordAuthEvent(this.db, {
        userId,
        result: "SUCCESS",
        reason: "MFA_ENABLED",
      });
    } else if (result.usedRecoveryCode) {
      await this.db
        .update(users)
        .set({ mfaRecoveryCodeHashes: result.remainingHashes, updatedAt: new Date() })
        .where(eq(users.id, userId));
    }
    await this.recentStore.mark(userId, this.env.MFA_RECENT_TTL_SECONDS);
    return {
      recoveryCodes,
      recentUntil: new Date(Date.now() + this.env.MFA_RECENT_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async disable(userId: string, code: string): Promise<void> {
    const user = await this.loadUser(userId);
    if (!user.mfaEnabledAt) {
      throw new AppError(409, "MFA_NOT_ENABLED", "MFA is not enabled");
    }
    const result = await this.verifyCode(user, code);
    if (!result.valid) {
      await recordAuthEvent(this.db, {
        userId,
        result: "FAILURE",
        reason: "INVALID_MFA_CODE",
      });
      throw new AppError(401, "INVALID_MFA_CODE", "Invalid or expired MFA code");
    }
    await this.db
      .update(users)
      .set({
        mfaSecretCiphertext: null,
        mfaEnabledAt: null,
        mfaRecoveryCodeHashes: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    await this.recentStore.clear(userId);
    await this.sessionVersion.bump(userId);
    await recordAuthEvent(this.db, {
      userId,
      result: "SUCCESS",
      reason: "MFA_DISABLED",
    });
  }

  private async verifyCode(
    user: typeof users.$inferSelect,
    code: string,
  ): Promise<{ valid: boolean; usedRecoveryCode: boolean; remainingHashes: string[] }> {
    const hashes = user.mfaRecoveryCodeHashes ?? [];
    if (!user.mfaSecretCiphertext) {
      throw new AppError(400, "MFA_NOT_SETUP", "MFA has not been set up");
    }
    const secret = this.crypto.decrypt(user.mfaSecretCiphertext);
    const totp = await verify({ secret, token: code, epochTolerance: 1 });
    if (totp.valid) return { valid: true, usedRecoveryCode: false, remainingHashes: hashes };

    const normalized = normalizeRecoveryCode(code);
    if (normalized.length > 0) {
      const hash = hashRecoveryCode(normalized);
      if (hashes.includes(hash)) {
        return {
          valid: true,
          usedRecoveryCode: true,
          remainingHashes: hashes.filter((item) => item !== hash),
        };
      }
    }
    return { valid: false, usedRecoveryCode: false, remainingHashes: hashes };
  }

  private async loadUser(userId: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw new AppError(404, "USER_NOT_FOUND", "User not found");
    return user;
  }
}
