import type {
  AuthSession,
  LoginInput,
  PlanTier,
  RegisterInput,
  UserProfile,
  UserRole,
} from "@starter/contract";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { AppDatabase } from "../../db/client.js";
import { users } from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";
import type { JwtTokenService, TokenClaims } from "./token.service.js";
import type { TokenBlacklistStore } from "./token-blacklist.js";

export interface AuthUserEntity {
  id: string;
  email: string;
  passwordHash: string | null;
  nickname: string;
  role: UserRole;
  planTier: PlanTier;
  createdAt: Date;
}

export interface AuthUserRepository {
  findByEmail(email: string): Promise<AuthUserEntity | null>;
  findById(id: string): Promise<AuthUserEntity | null>;
  create(input: {
    id: string;
    email: string;
    passwordHash: string;
    nickname: string;
    role: UserRole;
    planTier: PlanTier;
  }): Promise<AuthUserEntity>;
}

export class DrizzleAuthUserRepository implements AuthUserRepository {
  constructor(private readonly db: AppDatabase) {}

  async findByEmail(email: string): Promise<AuthUserEntity | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  }

  async findById(id: string): Promise<AuthUserEntity | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async create(input: {
    id: string;
    email: string;
    passwordHash: string;
    nickname: string;
    role: UserRole;
    planTier: PlanTier;
  }): Promise<AuthUserEntity> {
    const [created] = await this.db.insert(users).values(input).returning();
    if (!created) {
      throw new AppError(500, "USER_CREATE_FAILED", "Failed to create user account");
    }
    return created;
  }
}

export class InMemoryAuthUserRepository implements AuthUserRepository {
  private readonly byId = new Map<string, AuthUserEntity>();
  private readonly byEmail = new Map<string, AuthUserEntity>();

  async findByEmail(email: string): Promise<AuthUserEntity | null> {
    return this.byEmail.get(email) ?? null;
  }

  async findById(id: string): Promise<AuthUserEntity | null> {
    return this.byId.get(id) ?? null;
  }

  async create(input: {
    id: string;
    email: string;
    passwordHash: string;
    nickname: string;
    role: UserRole;
    planTier: PlanTier;
  }): Promise<AuthUserEntity> {
    const entity: AuthUserEntity = {
      ...input,
      createdAt: new Date(),
    };
    this.byId.set(entity.id, entity);
    this.byEmail.set(entity.email, entity);
    return entity;
  }
}

function toUserProfile(entity: AuthUserEntity): UserProfile {
  return {
    id: entity.id,
    email: entity.email,
    nickname: entity.nickname,
    role: entity.role,
    planTier: entity.planTier,
    createdAt: entity.createdAt.toISOString(),
  };
}

export class AuthService {
  constructor(
    private readonly usersRepo: AuthUserRepository,
    private readonly tokenService: JwtTokenService,
    private readonly blacklist: TokenBlacklistStore,
  ) {}

  async register(input: RegisterInput): Promise<AuthSession> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.usersRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const created = await this.usersRepo.create({
      id: `usr_${nanoid(20)}`,
      email: normalizedEmail,
      passwordHash,
      nickname: input.nickname?.trim() || normalizedEmail.split("@")[0] || "User",
      role: "USER",
      planTier: "FREE",
    });

    const pair = await this.tokenService.issuePair({
      userId: created.id,
      role: created.role,
      planTier: created.planTier,
    });

    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      expiresInSeconds: pair.expiresInSeconds,
      user: toUserProfile(created),
    };
  }

  async login(input: LoginInput): Promise<AuthSession> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.usersRepo.findByEmail(normalizedEmail);
    if (!user?.passwordHash) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const matched = await bcrypt.compare(input.password, user.passwordHash);
    if (!matched) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const pair = await this.tokenService.issuePair({
      userId: user.id,
      role: user.role,
      planTier: user.planTier,
    });

    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      expiresInSeconds: pair.expiresInSeconds,
      user: toUserProfile(user),
    };
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const claims = await this.tokenService.verifyRefresh(refreshToken);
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

    const pair = await this.tokenService.issuePair({
      userId: user.id,
      role: user.role,
      planTier: user.planTier,
    });

    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      expiresInSeconds: pair.expiresInSeconds,
      user: toUserProfile(user),
    };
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
        // 保持登出幂等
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
}
