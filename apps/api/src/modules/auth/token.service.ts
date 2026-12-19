import { jwtVerify, SignJWT } from "jose";
import { nanoid } from "nanoid";
import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";

export interface TokenClaims {
  sub: string;
  role: "USER" | "ADMIN";
  planTier: "FREE" | "PRO";
  jti: string;
  type: "access" | "refresh";
  exp: number;
  /** 会话版本：密码重置后自增，旧 Refresh Token 因版本不匹配而失效 */
  sv: number;
  /** 是否已完成 MFA（非 ADMIN 或未启用 MFA 时为 true） */
  mfa: boolean;
}

export class JwtTokenService {
  private readonly accessKey: Uint8Array;
  private readonly refreshKey: Uint8Array;

  constructor(private readonly env: AppEnv) {
    this.accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
    this.refreshKey = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
  }

  async issuePair(payload: {
    userId: string;
    role: "USER" | "ADMIN";
    planTier: "FREE" | "PRO";
    sessionVersion?: number;
    mfaVerified?: boolean;
  }) {
    const accessJti = nanoid();
    const refreshJti = nanoid();

    const accessToken = await new SignJWT({
      role: payload.role,
      planTier: payload.planTier,
      type: "access",
      sv: payload.sessionVersion ?? 0,
      mfa: payload.mfaVerified ?? true,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.userId)
      .setJti(accessJti)
      .setIssuedAt()
      .setExpirationTime(`${this.env.JWT_ACCESS_TTL_SECONDS}s`)
      .sign(this.accessKey);

    const refreshToken = await new SignJWT({
      role: payload.role,
      planTier: payload.planTier,
      type: "refresh",
      sv: payload.sessionVersion ?? 0,
      mfa: payload.mfaVerified ?? true,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.userId)
      .setJti(refreshJti)
      .setIssuedAt()
      .setExpirationTime(`${this.env.JWT_REFRESH_TTL_SECONDS}s`)
      .sign(this.refreshKey);

    return {
      accessToken,
      refreshToken,
      accessJti,
      refreshJti,
      expiresInSeconds: this.env.JWT_ACCESS_TTL_SECONDS,
    };
  }

  async verifyAccess(token: string): Promise<TokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.accessKey);
      if (payload.type !== "access" || !payload.sub || !payload.jti) {
        throw new AppError(401, "INVALID_TOKEN", "Invalid access token");
      }
      return {
        sub: String(payload.sub),
        role: payload.role as "USER" | "ADMIN",
        planTier: payload.planTier as "FREE" | "PRO",
        jti: String(payload.jti),
        type: "access",
        exp: typeof payload.exp === "number" ? payload.exp : 0,
        sv: typeof payload.sv === "number" ? payload.sv : 0,
        mfa: payload.mfa !== false,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(401, "INVALID_TOKEN", "Access token is invalid or expired");
    }
  }

  async verifyRefresh(token: string): Promise<TokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.refreshKey);
      if (payload.type !== "refresh" || !payload.sub || !payload.jti) {
        throw new AppError(401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
      }
      return {
        sub: String(payload.sub),
        role: payload.role as "USER" | "ADMIN",
        planTier: payload.planTier as "FREE" | "PRO",
        jti: String(payload.jti),
        type: "refresh",
        exp: typeof payload.exp === "number" ? payload.exp : 0,
        sv: typeof payload.sv === "number" ? payload.sv : 0,
        mfa: payload.mfa !== false,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired");
    }
  }

  remainingTtlSeconds(claims: TokenClaims, nowMs = Date.now()): number {
    const remaining = Math.ceil(claims.exp - nowMs / 1000);
    return Math.max(1, remaining);
  }
}
