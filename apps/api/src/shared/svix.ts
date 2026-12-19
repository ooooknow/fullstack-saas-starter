import { createHmac, timingSafeEqual } from "node:crypto";

export interface VerifySvixParams {
  /** Svix 签名密钥，形如 `whsec_<base64>` */
  secret: string;
  /** `svix-id` 请求头 */
  id: string;
  /** `svix-timestamp` 请求头（秒级） */
  timestamp: string;
  /** `svix-signature` 请求头，可含多个空格分隔的 `v1,<base64>` */
  signatureHeader: string;
  /** 原始请求体（必须与发送方逐字节一致） */
  rawBody: string;
  toleranceSeconds: number;
  nowSeconds?: number;
}

function decodeSecret(secret: string): Buffer | null {
  const raw = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  const key = Buffer.from(raw, "base64");
  return key.length > 0 ? key : null;
}

/**
 * 校验 Svix（Resend webhook）签名：签名内容为 `${id}.${timestamp}.${body}`，
 * 密钥为 `whsec_` 前缀后 base64 解码的字节串，摘要 base64 比较。
 */
export function verifySvixSignature(params: VerifySvixParams): boolean {
  if (!params.secret || !params.id || !params.timestamp) return false;
  const timestamp = Number(params.timestamp);
  if (!Number.isFinite(timestamp)) return false;
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > params.toleranceSeconds) return false;

  const key = decodeSecret(params.secret);
  if (!key) return false;

  const expected = createHmac("sha256", key)
    .update(`${params.id}.${params.timestamp}.${params.rawBody}`)
    .digest();

  return params.signatureHeader
    .split(" ")
    .filter(Boolean)
    .some((entry) => {
      const separator = entry.indexOf(",");
      if (separator <= 0) return false;
      if (entry.slice(0, separator) !== "v1") return false;
      const provided = Buffer.from(entry.slice(separator + 1), "base64");
      return provided.length === expected.length && timingSafeEqual(provided, expected);
    });
}

/** 测试与本地联调用的签名生成器，与 Svix 发送侧算法一致 */
export function signSvixPayload(params: {
  secret: string;
  id: string;
  timestamp: string;
  rawBody: string;
}): string {
  const key = decodeSecret(params.secret);
  if (!key) throw new Error("Invalid svix secret");
  const digest = createHmac("sha256", key)
    .update(`${params.id}.${params.timestamp}.${params.rawBody}`)
    .digest("base64");
  return `v1,${digest}`;
}
