import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const CIPHER_PREFIX = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;

/** 密钥派生：SHA-256 归一化为 32 字节，兼容任意长度的环境变量密钥 */
function deriveKey32(secretKey: string): Buffer {
  return createHash("sha256").update(secretKey, "utf8").digest();
}

/**
 * 通用敏感字段加密（AES-256-GCM，随机 IV + 认证标签 + AAD 绑定归属）。
 * 输出格式 `v1:<iv>:<tag>:<ciphertext>`（base64）。
 */
export function encryptSecret(plaintext: string, secretKey: string, aad: string): string {
  const key = deriveKey32(secretKey);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext, "utf8")), cipher.final()]);
  return [
    CIPHER_PREFIX,
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/** 解密敏感字段；AAD 不匹配、密文被篡改或格式非法时统一抛错，由调用方转换为业务错误。 */
export function decryptSecret(ciphertext: string, secretKey: string, aad: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new Error("Unsupported ciphertext version");
  }
  const [, ivB64, tagB64, dataB64] = parts as [string, string, string, string];
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  if (iv.length !== IV_LENGTH_BYTES || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error("Invalid IV or auth tag length");
  }
  const key = deriveKey32(secretKey);
  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH_BYTES });
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

/** 生成仅保留尾号的脱敏预览（如 `***4f2a`） */
export function maskSecretTail(value: string, visibleTail = 4): string {
  const trimmed = value.trim();
  if (trimmed.length <= visibleTail) return "***";
  return `***${trimmed.slice(-visibleTail)}`;
}
