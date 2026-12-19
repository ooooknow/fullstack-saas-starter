import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const planTierEnum = pgEnum("plan_tier", ["FREE", "PRO"]);
export const userRoleEnum = pgEnum("user_role", ["USER", "ADMIN"]);
export const userStatusEnum = pgEnum("user_status", ["ACTIVE", "DISABLED", "DELETED"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
]);
export const authEventResultEnum = pgEnum("auth_event_result", ["SUCCESS", "FAILURE"]);
export const feedbackTypeEnum = pgEnum("feedback_type", ["BUG", "IDEA", "OTHER"]);
export const feedbackStatusEnum = pgEnum("feedback_status", ["OPEN", "RESOLVED"]);

/** 1. 用户主表（邮箱密码 / Google OAuth / 套餐 / 角色 / 状态 / 配额 / MFA） */
export const users = pgTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash"),
    googleSub: varchar("google_sub", { length: 128 }),
    nickname: varchar("nickname", { length: 64 }).notNull().default("User"),
    avatarUrl: text("avatar_url"),
    role: userRoleEnum("role").notNull().default("USER"),
    status: userStatusEnum("status").notNull().default("ACTIVE"),
    planTier: planTierEnum("plan_tier").notNull().default("FREE"),
    stripeCustomerId: varchar("stripe_customer_id", { length: 128 }),
    quotaOverrides: jsonb("quota_overrides").$type<Record<string, number | null>>(),
    mfaSecretCiphertext: text("mfa_secret_ciphertext"),
    mfaEnabledAt: timestamp("mfa_enabled_at", { withTimezone: true }),
    mfaRecoveryCodeHashes: jsonb("mfa_recovery_code_hashes").$type<string[]>(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    disabledAt: timestamp("disabled_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_users_email").on(table.email),
    uniqueIndex("uq_users_google_sub").on(table.googleSub),
    uniqueIndex("uq_users_stripe_customer").on(table.stripeCustomerId),
    index("users_status_created_idx").on(table.status, table.createdAt),
    index("users_role_created_idx").on(table.role, table.createdAt),
    index("users_plan_created_idx").on(table.planTier, table.createdAt),
  ],
);

/** 2. Admin 操作审计：只追加，不提供删除接口；metadata 必须经字段白名单/脱敏 */
export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    actorId: varchar("actor_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    actorEmail: varchar("actor_email", { length: 255 }).notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("target_type", { length: 32 }).notNull(),
    targetId: varchar("target_id", { length: 64 }).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    requestId: varchar("request_id", { length: 64 }),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 512 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("admin_audit_actor_created_idx").on(table.actorId, table.createdAt),
    index("admin_audit_target_created_idx").on(table.targetType, table.targetId, table.createdAt),
    index("admin_audit_created_idx").on(table.createdAt),
  ],
);

/** 3. 认证事件：登录成功/失败、刷新拒绝等；emailHash 用于防枚举审计 */
export const authEvents = pgTable(
  "auth_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    emailHash: varchar("email_hash", { length: 64 }),
    result: authEventResultEnum("result").notNull(),
    reason: varchar("reason", { length: 64 }),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 512 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("auth_events_user_created_idx").on(table.userId, table.createdAt),
    index("auth_events_created_idx").on(table.createdAt),
  ],
);

/** 4. 用户反馈收件箱 */
export const feedbackEntries = pgTable(
  "feedback_entries",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    type: feedbackTypeEnum("type").notNull(),
    content: text("content").notNull(),
    status: feedbackStatusEnum("status").notNull().default("OPEN"),
    adminNote: text("admin_note"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: varchar("resolved_by", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("feedback_status_created_idx").on(table.status, table.createdAt),
    index("feedback_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/** 5. 系统设置：只允许白名单 key，value 为 JSON；严禁存密钥 */
export const systemSettings = pgTable("system_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: varchar("updated_by", { length: 36 }).references(() => users.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 6. 产品运营事件：type 为字符串，允许各产品自行定义领域事件 */
export const userEvents = pgTable(
  "user_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    type: varchar("type", { length: 64 }).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("user_events_type_created_idx").on(table.type, table.createdAt),
    index("user_events_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/** 7. 订阅状态表 */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 32 }).notNull().default("stripe"),
    providerSubId: varchar("provider_sub_id", { length: 128 }).notNull(),
    priceId: varchar("price_id", { length: 128 }).notNull(),
    status: subscriptionStatusEnum("status").notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_subscriptions_provider_sub").on(table.providerSubId),
    index("idx_subscriptions_user_status").on(table.userId, table.status),
  ],
);

/** 8. 支付 Webhook 事件幂等防重表 */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    provider: varchar("provider", { length: 32 }).notNull(),
    providerEventId: varchar("provider_event_id", { length: 128 }).notNull(),
    eventType: varchar("event_type", { length: 120 }).notNull(),
    payload: jsonb("payload").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("uq_payment_events_provider_id").on(table.providerEventId)],
);

export type UserRecord = typeof users.$inferSelect;
