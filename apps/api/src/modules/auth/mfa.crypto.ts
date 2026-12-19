import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { AppEnv } from "../../config/env.js";

function resolveKey(env: AppEnv): Buffer {
  const configured = env.MFA_ENCRYPTION_KEY.trim();
  const material =
    configured.length > 0 ? configured : env.NODE_ENV !== "production" ? env.JWT_ACCESS_SECRET : "";
  if (!material) throw new Error("MFA encryption key is not configured");
  return createHash("sha256").update(material).digest();
}

export function createMfaCrypto(env: AppEnv) {
  const key = resolveKey(env);
  return {
    encrypt(plain: string): string {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
    },
    decrypt(payload: string): string {
      const raw = Buffer.from(payload, "base64");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const encrypted = raw.subarray(28);
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
    },
  };
}

export function normalizeRecoveryCode(code: string): string {
  return code.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}
