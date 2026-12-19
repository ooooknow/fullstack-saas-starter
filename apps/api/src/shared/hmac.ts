import { createHmac, timingSafeEqual } from "node:crypto";

export function computeHmacSha256Hex(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

/** 恒定时间比较，兼容 `sha256=` 前缀与大小写差异 */
export function timingSafeEqualHex(expectedHex: string, provided: string): boolean {
  const normalized = provided
    .trim()
    .toLowerCase()
    .replace(/^sha256=/, "");
  const expected = expectedHex
    .trim()
    .toLowerCase()
    .replace(/^sha256=/, "");
  if (normalized.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(normalized, "hex"));
  } catch {
    return false;
  }
}

/** 恒定时间比较 Bearer Token（用于 Uptime Kuma Webhook） */
export function verifyBearerToken(secret: string, authorization: string | undefined): boolean {
  if (!secret || !authorization) return false;
  const provided = authorization.replace(/^Bearer\s+/i, "").trim();
  const expectedBuffer = Buffer.from(secret, "utf8");
  const providedBuffer = Buffer.from(provided, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, providedBuffer);
}

export interface VerifyHmacParams {
  secret: string;
  timestamp: string;
  rawBody: string;
  signature: string;
  toleranceSeconds: number;
  nowSeconds?: number;
}

/** 校验 `${timestamp}.${rawBody}` 的 HMAC-SHA256，并限制时间戳漂移防重放 */
export function verifyWebhookHmac(params: VerifyHmacParams): boolean {
  if (!params.secret) return false;
  const timestamp = Number(params.timestamp);
  if (!Number.isFinite(timestamp)) return false;
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > params.toleranceSeconds) return false;
  const expected = computeHmacSha256Hex(params.secret, `${params.timestamp}.${params.rawBody}`);
  return timingSafeEqualHex(expected, params.signature);
}
