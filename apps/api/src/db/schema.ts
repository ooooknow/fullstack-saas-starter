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
export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
]);

/** 1. 用户主表（支持邮箱密码 + Google/OAuth + 会员套餐 + 管理员角色） */
export const users = pgTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash"),
    oauthSubject: varchar("oauth_subject", { length: 128 }),
    nickname: varchar("nickname", { length: 64 }).notNull().default("User"),
    role: userRoleEnum("role").notNull().default("USER"),
    planTier: planTierEnum("plan_tier").notNull().default("FREE"),
    stripeCustomerId: varchar("stripe_customer_id", { length: 128 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_users_email").on(table.email),
    uniqueIndex("uq_users_stripe_customer").on(table.stripeCustomerId),
  ],
);

/** 2. 订阅状态表 */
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

/** 3. 支付 Webhook 事件幂等防重表（海外 Stripe / 国内微信支付宝共用） */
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
