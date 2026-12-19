import type { PlanTier, UserRole, UserStatus } from "@app/contract";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { AppDatabase } from "../../db/client.js";
import { type UserRecord, users } from "../../db/schema.js";
import { DEMO_USER_EMAIL, DEMO_USER_ID } from "../../shared/demo.js";

export type AuthUserEntity = UserRecord;

export interface CreateAuthUserInput {
  id: string;
  email: string;
  passwordHash: string | null;
  nickname: string;
  role: UserRole;
  planTier: PlanTier;
  status?: UserStatus;
}

export type AuthUserPatch = Partial<
  Pick<
    UserRecord,
    "nickname" | "avatarUrl" | "lastLoginAt" | "status" | "planTier" | "disabledAt" | "deletedAt"
  >
>;

export interface AuthUserRepository {
  findByEmail(email: string): Promise<AuthUserEntity | null>;
  findById(id: string): Promise<AuthUserEntity | null>;
  create(input: CreateAuthUserInput): Promise<AuthUserEntity>;
  update(id: string, patch: AuthUserPatch): Promise<AuthUserEntity | null>;
  findOrCreateDemo(): Promise<AuthUserEntity>;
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

  async create(input: CreateAuthUserInput): Promise<AuthUserEntity> {
    const [created] = await this.db.insert(users).values(input).returning();
    if (!created) throw new Error("Failed to create user account");
    return created;
  }

  async update(id: string, patch: AuthUserPatch): Promise<AuthUserEntity | null> {
    const [updated] = await this.db
      .update(users)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated ?? null;
  }

  async findOrCreateDemo(): Promise<AuthUserEntity> {
    const existing = await this.findByEmail(DEMO_USER_EMAIL);
    if (existing) return existing;
    await this.db
      .insert(users)
      .values({
        id: DEMO_USER_ID,
        email: DEMO_USER_EMAIL,
        passwordHash: null,
        nickname: "Demo Explorer",
        role: "USER",
        planTier: "PRO",
      })
      .onConflictDoNothing({ target: users.email });
    const created = await this.findByEmail(DEMO_USER_EMAIL);
    if (!created) throw new Error("Failed to prepare demo account");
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

  async create(input: CreateAuthUserInput): Promise<AuthUserEntity> {
    const now = new Date();
    const entity: AuthUserEntity = {
      id: input.id,
      email: input.email,
      passwordHash: input.passwordHash,
      googleSub: null,
      nickname: input.nickname,
      avatarUrl: null,
      role: input.role,
      status: input.status ?? "ACTIVE",
      planTier: input.planTier,
      stripeCustomerId: null,
      quotaOverrides: null,
      mfaSecretCiphertext: null,
      mfaEnabledAt: null,
      mfaRecoveryCodeHashes: null,
      lastLoginAt: null,
      disabledAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.byId.set(entity.id, entity);
    this.byEmail.set(entity.email, entity);
    return entity;
  }

  async update(id: string, patch: AuthUserPatch): Promise<AuthUserEntity | null> {
    const current = this.byId.get(id);
    if (!current) return null;
    const next: AuthUserEntity = { ...current, ...patch, updatedAt: new Date() };
    this.byId.set(id, next);
    this.byEmail.set(next.email, next);
    return next;
  }

  async findOrCreateDemo(): Promise<AuthUserEntity> {
    const existing = await this.findByEmail(DEMO_USER_EMAIL);
    if (existing) return existing;
    return this.create({
      id: DEMO_USER_ID,
      email: DEMO_USER_EMAIL,
      passwordHash: null,
      nickname: "Demo Explorer",
      role: "USER",
      planTier: "PRO",
    });
  }
}

export function createInMemoryUserId(): string {
  return `usr_${nanoid(20)}`;
}
