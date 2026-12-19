import type {
  AuthSessionResponse,
  LoginInput,
  RegisterInput,
  UpdateMeInput,
  UserProfile,
} from "@app/contract";
import bcrypt from "bcryptjs";
import { AppError } from "../../shared/errors.js";
import { normalizeNickname } from "./auth.profile.js";
import type { AuthUserEntity, AuthUserRepository } from "./auth.repository.js";
import type { AuthEventInput } from "./auth-events.js";
import { InMemorySessionVersionStore, type SessionVersionStore } from "./session-version.store.js";
import type { JwtTokenService, TokenClaims } from "./token.service.js";
import type { TokenBlacklistStore } from "./token-blacklist.js";

export interface AuthTelemetry {
  recordAuthEvent?(input: AuthEventInput): Promise<void>;
  recordUserLogin?(userId: string): Promise<void>;
}

function toUserProfile(record: AuthUserEntity): UserProfile {
  return {
    id: record.id,
    email: record.email,
    nickname: record.nickname,
    avatarUrl: record.avatarUrl,
    role: record.role,
    planTier: record.planTier,
  };
}

export class AuthService {
  constructor(
    private readonly usersRepo: AuthUserRepository,
    private readonly tokenService: JwtTokenService,
    private readonly blacklist: TokenBlacklistStore,
    private readonly sessionVersion: SessionVersionStore = new InMemorySessionVersionStore(),
    private readonly telemetry: AuthTelemetry = {},
  ) {}

  private async issueSession(
    user: AuthUserEntity,
    mfaVerified: boolean,
  ): Promise<AuthSessionResponse> {
    const pair = await this.tokenService.issuePair({
      userId: user.id,
      role: user.role,
      planTier: user.planTier,
      sessionVersion: await this.sessionVersion.get(user.id),
      mfaVerified,
    });
    return {
      user: toUserProfile(user),
      tokens: {
        accessToken: pair.accessToken,
        refreshToken: pair.refreshToken,
        expiresInSeconds: pair.expiresInSeconds,
      },
      mfaRequired: Boolean(user.mfaEnabledAt) && !mfaVerified,
    };
  }

  async register(
    input: RegisterInput,
    context?: Pick<AuthEventInput, "ip" | "userAgent">,
  ): Promise<AuthSessionResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.usersRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const nickname = input.nickname?.trim() || normalizedEmail.split("@")[0] || "User";
    const created = await this.usersRepo.create({
      id: `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`,
      email: normalizedEmail,
      passwordHash,
      nickname,
      role: "USER",
      planTier: "FREE",
    });

    await this.telemetry.recordAuthEvent?.({
      userId: created.id,
      email: created.email,
      result: "SUCCESS",
      reason: "REGISTER",
      ...context,
    });
    return this.issueSession(created, true);
  }

  async login(
    input: LoginInput,
    context?: Pick<AuthEventInput, "ip" | "userAgent">,
  ): Promise<AuthSessionResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.usersRepo.findByEmail(normalizedEmail);

    if (!user?.passwordHash) {
      await this.telemetry.recordAuthEvent?.({
        email: normalizedEmail,
        result: "FAILURE",
        reason: "INVALID_CREDENTIALS",
        ...context,
      });
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const matched = await bcrypt.compare(input.password, user.passwordHash);
    if (!matched) {
      await this.telemetry.recordAuthEvent?.({
        userId: user.id,
        email: normalizedEmail,
        result: "FAILURE",
        reason: "INVALID_CREDENTIALS",
        ...context,
      });
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    if (user.status !== "ACTIVE") {
      await this.telemetry.recordAuthEvent?.({
        userId: user.id,
        email: normalizedEmail,
        result: "FAILURE",
        reason: user.status === "DELETED" ? "ACCOUNT_DELETED" : "ACCOUNT_DISABLED",
        ...context,
      });
      throw new AppError(
        403,
        user.status === "DELETED" ? "ACCOUNT_DELETED" : "ACCOUNT_DISABLED",
        "This account is not active",
      );
    }

    await this.usersRepo.update(user.id, { lastLoginAt: new Date() });
    await this.telemetry.recordAuthEvent?.({
      userId: user.id,
      email: normalizedEmail,
      result: "SUCCESS",
      reason: "LOGIN",
      ...context,
    });
    await this.telemetry.recordUserLogin?.(user.id);

    return this.issueSession(user, !user.mfaEnabledAt);
  }

  async loginAsDemo(): Promise<AuthSessionResponse> {
    const user = await this.usersRepo.findOrCreateDemo();
    return this.issueSession(user, true);
  }

  async refresh(refreshToken: string): Promise<AuthSessionResponse> {
    const claims = await this.tokenService.verifyRefresh(refreshToken);

    const currentVersion = await this.sessionVersion.get(claims.sub);
    if (claims.sv !== currentVersion) {
      throw new AppError(401, "SESSION_REVOKED", "Session has been revoked");
    }

    const claimed = await this.blacklist.claimOnce(
      claims.jti,
      this.tokenService.remainingTtlSeconds(claims),
    );
    if (!claimed) {
      throw new AppError(401, "TOKEN_REVOKED", "Refresh token has already been revoked");
    }

    const user = await this.usersRepo.findById(claims.sub);
    if (!user) {
      throw new AppError(401, "USER_NOT_FOUND", "User account no longer exists");
    }
    if (user.status !== "ACTIVE") {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account is not active");
    }
    if (user.mfaEnabledAt && !claims.mfa) {
      throw new AppError(401, "MFA_REQUIRED", "Multi-factor verification is required");
    }

    return this.issueSession(user, claims.mfa);
  }

  async logout(params: { accessClaims?: TokenClaims; refreshToken?: string }): Promise<void> {
    if (params.accessClaims) {
      await this.blacklist.revoke(
        params.accessClaims.jti,
        this.tokenService.remainingTtlSeconds(params.accessClaims),
      );
    }

    if (params.refreshToken) {
      try {
        const refreshClaims = await this.tokenService.verifyRefresh(params.refreshToken);
        await this.blacklist.revoke(
          refreshClaims.jti,
          this.tokenService.remainingTtlSeconds(refreshClaims),
        );
      } catch {
        // 登出幂等：过期或损坏的 refresh token 不报错
      }
    }
  }

  async getMe(userId: string): Promise<UserProfile> {
    const user = await this.usersRepo.findById(userId);
    if (!user) {
      throw new AppError(401, "USER_NOT_FOUND", "Authenticated user not found");
    }
    return toUserProfile(user);
  }

  async issueMfaSession(userId: string): Promise<AuthSessionResponse> {
    const user = await this.usersRepo.findById(userId);
    if (!user) throw new AppError(401, "USER_NOT_FOUND", "Authenticated user not found");
    if (user.status !== "ACTIVE") {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account is not active");
    }
    return this.issueSession(user, true);
  }

  async updateProfile(userId: string, input: UpdateMeInput): Promise<UserProfile> {
    const patch: { nickname?: string; avatarUrl?: string | null } = {};
    if (input.nickname !== undefined) patch.nickname = normalizeNickname(input.nickname);
    if (input.avatarUrl !== undefined) patch.avatarUrl = input.avatarUrl;
    if (Object.keys(patch).length === 0) {
      throw new AppError(400, "EMPTY_PROFILE_UPDATE", "No profile fields to update");
    }
    const updated = await this.usersRepo.update(userId, patch);
    if (!updated) throw new AppError(401, "USER_NOT_FOUND", "Authenticated user not found");
    return toUserProfile(updated);
  }
}
