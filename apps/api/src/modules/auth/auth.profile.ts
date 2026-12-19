import { AppError } from "../../shared/errors.js";

export const NICKNAME_MAX_LENGTH = 32;

export function normalizeNickname(raw: string): string {
  const nickname = raw.trim();
  if (nickname.length < 1 || nickname.length > NICKNAME_MAX_LENGTH) {
    throw new AppError(
      400,
      "INVALID_NICKNAME",
      `Nickname must be between 1 and ${NICKNAME_MAX_LENGTH} characters`,
    );
  }
  return nickname;
}

/**
 * 头像 URL 白名单：仅允许 API 公开地址与 AVATAR_ALLOWED_ORIGINS 显式配置的 origin，
 * 拒绝 javascript:/data: 等可执行协议，避免把用户输入直接塞进 <img src>。
 */
export function isAllowedAvatarUrl(
  raw: string,
  apiPublicOrigin: string,
  extraOrigins: readonly string[] = [],
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  const allowed = new Set<string>();
  for (const origin of [apiPublicOrigin, ...extraOrigins]) {
    try {
      allowed.add(new URL(origin).origin);
    } catch {
      // 忽略非法 origin 配置
    }
  }
  return allowed.has(parsed.origin);
}

export type AvatarImageMime = "image/png" | "image/jpeg" | "image/webp";

/** 通过文件头嗅探真实图片类型，防止伪造 Content-Type 上传可执行内容 */
export function detectAvatarMime(buffer: Buffer): AvatarImageMime | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export const AVATAR_EXTENSION_BY_MIME: Record<AvatarImageMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function buildAvatarUrl(apiPublicUrl: string, storageKey: string): string {
  const token = Buffer.from(storageKey, "utf8").toString("base64url");
  return `${apiPublicUrl.replace(/\/$/, "")}/api/v1/avatars/${token}`;
}

export function decodeAvatarToken(token: string): string | null {
  try {
    const key = Buffer.from(token, "base64url").toString("utf8");
    return key.startsWith("avatars/") && !key.includes("..") ? key : null;
  } catch {
    return null;
  }
}
