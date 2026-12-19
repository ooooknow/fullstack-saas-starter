import { z } from "zod";

export * from "./errors.js";

export const PlanTierSchema = z.enum(["FREE", "PRO"]);
export const UserRoleSchema = z.enum(["USER", "ADMIN"]);
export const UserStatusSchema = z.enum(["ACTIVE", "DISABLED", "DELETED"]);

export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  requestId: z.string().optional(),
});

export const OkResponseSchema = z.object({
  ok: z.literal(true),
});

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
});

export const ReadinessResponseSchema = z.object({
  status: z.enum(["ready", "degraded"]),
  checks: z.object({
    database: z.enum(["ok", "down"]),
    redis: z.enum(["ok", "down"]),
  }),
  timestamp: z.string(),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNext: z.boolean(),
});

export const UserProfileSchema = z.object({
  id: z.string(),
  email: z.email(),
  nickname: z.string(),
  avatarUrl: z.string().nullable().optional(),
  role: UserRoleSchema,
  planTier: PlanTierSchema,
  createdAt: z.string().optional(),
});

/** 匿名会话探测：未登录返回 200 + user=null，避免首屏 401 噪声 */
export const SessionProbeResponseSchema = z.object({
  user: UserProfileSchema.nullable(),
});

export const RegisterInputSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(72),
  nickname: z.string().min(1).max(64).optional(),
});

export const LoginInputSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(72),
});

export const RefreshTokenInputSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const LogoutInputSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const TokenPairSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresInSeconds: z.number().int().positive(),
});

export const AuthSessionSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresInSeconds: z.number().int().positive(),
  user: UserProfileSchema,
});

/** 双 Token 会话响应：Admin/Web 统一使用 `tokens` 嵌套结构 */
export const AuthSessionResponseSchema = z.object({
  user: UserProfileSchema,
  tokens: TokenPairSchema,
  mfaRequired: z.boolean().default(false),
});

export const MfaStatusResponseSchema = z.object({
  enabled: z.boolean(),
  enabledAt: z.string().nullable(),
  recentlyVerified: z.boolean(),
});

export const MfaSetupResponseSchema = z.object({
  secret: z.string(),
  otpauthUrl: z.string(),
});

export const MfaVerifyInputSchema = z.object({
  code: z.string().trim().min(6).max(16),
});

export const MfaVerifyResponseSchema = z.object({
  user: UserProfileSchema,
  tokens: TokenPairSchema,
  mfaRequired: z.literal(false),
  recoveryCodes: z.array(z.string()).optional(),
  recentUntil: z.string(),
});

export const MfaDisableInputSchema = MfaVerifyInputSchema;

export const ForgotPasswordInputSchema = z.object({
  email: z.email(),
});

export const ResetPasswordInputSchema = z.object({
  token: z.string().min(10).max(512),
  newPassword: z.string().min(8).max(72),
});

export const AuthConfigResponseSchema = z.object({
  passwordReset: z.boolean(),
  googleOAuth: z.boolean(),
});

export const UpdateMeInputSchema = z
  .object({
    nickname: z.string().trim().min(1).max(32).optional(),
    avatarUrl: z.url().max(2048).nullable().optional(),
  })
  .refine((value) => value.nickname !== undefined || value.avatarUrl !== undefined, {
    message: "At least one profile field is required",
  });

export const MeResponseSchema = z.object({
  user: UserProfileSchema,
});

export const QuotaBucketStatusSchema = z.object({
  scope: z.string(),
  limit: z.number().int().nonnegative().nullable(),
  used: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative().nullable(),
  resetInSeconds: z.number().int().nonnegative(),
});

export const QuotaSnapshotResponseSchema = z.object({
  planTier: PlanTierSchema,
  quotas: z.array(QuotaBucketStatusSchema),
});

export const BillingCheckoutInputSchema = z.object({
  priceId: z.string().min(1),
  successUrl: z.url(),
  cancelUrl: z.url(),
});

// ============================================================
// Admin / Feedback / Settings / Queue / Metrics
// ============================================================

export const AdminOverviewResponseSchema = z.object({
  totals: z.object({
    users: z.number().int().nonnegative(),
    activeUsers: z.number().int().nonnegative(),
    disabledUsers: z.number().int().nonnegative(),
    admins: z.number().int().nonnegative(),
    proUsers: z.number().int().nonnegative(),
    paymentEvents: z.number().int().nonnegative(),
    failedJobs: z.number().int().nonnegative(),
  }),
  /** 产品领域扩展统计：由 AdminDomainPort 注入 */
  domain: z.record(z.string(), z.unknown()).optional(),
  generatedAt: z.string(),
});

export const AdminSubscriptionStatusSchema = z.enum(["ACTIVE", "PAST_DUE", "CANCELED"]);

export const AdminUserItemSchema = z.object({
  id: z.string(),
  email: z.email(),
  nickname: z.string(),
  role: UserRoleSchema,
  status: UserStatusSchema,
  planTier: PlanTierSchema,
  subscriptionStatus: AdminSubscriptionStatusSchema.nullable(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});

export const AdminUsersQuerySchema = PaginationQuerySchema.extend({
  search: z.string().max(255).optional(),
  role: UserRoleSchema.optional(),
  status: UserStatusSchema.optional(),
  planTier: PlanTierSchema.optional(),
});

export const AdminUsersListResponseSchema = z.object({
  items: z.array(AdminUserItemSchema),
  pagination: PaginationMetaSchema,
});

export const AdminUpdateUserPlanInputSchema = z.object({ planTier: PlanTierSchema });
export const AdminUpdateUserRoleInputSchema = z.object({ role: UserRoleSchema });
export const AdminUpdateUserStatusInputSchema = z.object({ status: UserStatusSchema });

export const AdminAuditLogItemSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorEmail: z.email(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  metadata: z.record(z.string(), z.unknown()),
  requestId: z.string().nullable(),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: z.string(),
});

export const AdminAuditLogsQuerySchema = PaginationQuerySchema.extend({
  action: z.string().max(64).optional(),
  actorId: z.string().max(64).optional(),
  actorEmail: z.string().max(255).optional(),
  targetType: z.string().max(64).optional(),
  targetId: z.string().max(64).optional(),
});

export const AdminAuditLogsListResponseSchema = z.object({
  items: z.array(AdminAuditLogItemSchema),
  pagination: PaginationMetaSchema,
});

/** 通用配额覆盖：键由产品自行定义，值 null 表示继承默认策略 */
export const AdminQuotaOverridesSchema = z.record(
  z.string().regex(/^[a-z][a-z0-9_]{0,31}$/),
  z.number().int().nonnegative().nullable(),
);

export const AdminUpdateUserQuotaInputSchema = z.object({ quotas: AdminQuotaOverridesSchema });

/** 通用用户用量计数：由产品通过 AdminDomainPort 注入 */
export const AdminUserCountsSchema = z.record(z.string(), z.number().int().nonnegative());

export const AdminUserDetailSchema = AdminUserItemSchema.extend({
  quotaOverrides: AdminQuotaOverridesSchema,
  counts: AdminUserCountsSchema,
  recentAudit: z.array(AdminAuditLogItemSchema),
});

export const FeedbackTypeSchema = z.enum(["BUG", "IDEA", "OTHER"]);
export const FeedbackStatusSchema = z.enum(["OPEN", "RESOLVED"]);

export const SubmitFeedbackInputSchema = z.object({
  type: FeedbackTypeSchema,
  content: z.string().trim().min(10).max(2000),
});

export const SubmitFeedbackResponseSchema = z.object({ ok: z.literal(true), id: z.string() });

export const FeedbackItemSchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  userEmail: z.email().nullable(),
  type: FeedbackTypeSchema,
  content: z.string(),
  status: FeedbackStatusSchema,
  adminNote: z.string().nullable(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
  resolvedBy: z.string().nullable(),
});

export const AdminFeedbackQuerySchema = PaginationQuerySchema.extend({
  status: FeedbackStatusSchema.optional(),
  type: FeedbackTypeSchema.optional(),
});

export const AdminFeedbackListResponseSchema = z.object({
  items: z.array(FeedbackItemSchema),
  pagination: PaginationMetaSchema,
});

export const AdminUpdateFeedbackInputSchema = z.object({
  status: FeedbackStatusSchema,
  adminNote: z.string().max(500).nullable().optional(),
});

export const AdminSystemSettingsSchema = z.object({
  registrationEnabled: z.boolean(),
  feedbackEnabled: z.boolean(),
  maintenanceMode: z.boolean(),
  announcement: z.string().max(500),
});

export const PublicConfigResponseSchema = AdminSystemSettingsSchema;

export const AdminQueueSummarySchema = z.object({
  name: z.string(),
  waiting: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  paused: z.boolean(),
});

export const AdminQueueListResponseSchema = z.object({ items: z.array(AdminQueueSummarySchema) });

export const AdminQueueJobDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  state: z.string(),
  attemptsMade: z.number().int().nonnegative(),
  failedReason: z.string().nullable(),
  createdAt: z.string(),
  processedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  data: z.record(z.string(), z.unknown()),
});

export const AdminQueueBulkRetryResponseSchema = z.object({
  ok: z.literal(true),
  retried: z.number().int().nonnegative(),
});

export const AdminQueueJobSchema = z.object({
  id: z.string(),
  name: z.string(),
  attemptsMade: z.number().int().nonnegative(),
  failedReason: z.string(),
  createdAt: z.string(),
});

export const AdminQueueSnapshotSchema = z.object({
  queue: z.string(),
  waiting: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  paused: z.boolean(),
  failedJobs: z.array(AdminQueueJobSchema),
});

export const AdminQueueRetryResponseSchema = z.object({ ok: z.literal(true), jobId: z.string() });

export const AdminMetricsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

export const AdminMetricsEventDefinitionSchema = z.object({
  key: z.string(),
  labelKey: z.string(),
});

export const AdminMetricsDailyPointSchema = z.object({
  date: z.string(),
  newUsers: z.number().int().nonnegative(),
  activeUsers: z.number().int().nonnegative(),
  events: z.record(z.string(), z.number().int().nonnegative()),
});

export const AdminMetricsRetentionSchema = z.object({
  d1: z.number().min(0).max(100),
  d7: z.number().min(0).max(100),
  d30: z.number().min(0).max(100),
});

export const AdminMetricsResponseSchema = z.object({
  range: z.object({ from: z.string(), to: z.string(), days: z.number().int().positive() }),
  totals: z.object({
    newUsers: z.number().int().nonnegative(),
    activeUsers: z.number().int().nonnegative(),
    events: z.number().int().nonnegative(),
  }),
  daily: z.array(AdminMetricsDailyPointSchema),
  eventDefinitions: z.array(AdminMetricsEventDefinitionSchema),
  retention: AdminMetricsRetentionSchema,
});

export const AdminAuthEventItemSchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  emailHash: z.string().nullable(),
  result: z.enum(["SUCCESS", "FAILURE"]),
  reason: z.string().nullable(),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: z.string(),
});

export const AdminAuthEventsQuerySchema = PaginationQuerySchema.extend({
  userId: z.string().max(64).optional(),
  result: z.enum(["SUCCESS", "FAILURE"]).optional(),
  reason: z.string().max(64).optional(),
});

export const AdminAuthEventsListResponseSchema = z.object({
  items: z.array(AdminAuthEventItemSchema),
  pagination: PaginationMetaSchema,
});

export const AdminPaymentEventItemSchema = z.object({
  id: z.string(),
  provider: z.string(),
  providerEventId: z.string(),
  eventType: z.string(),
  processedAt: z.string(),
  payload: z.record(z.string(), z.unknown()),
  customerId: z.string().nullable().optional(),
  amountTotal: z.number().int().nonnegative().nullable().optional(),
  currency: z.string().nullable().optional(),
});

export const AdminPaymentEventsQuerySchema = PaginationQuerySchema.extend({
  provider: z.string().max(32).optional(),
  eventType: z.string().max(120).optional(),
});

export const AdminPaymentEventsListResponseSchema = z.object({
  items: z.array(AdminPaymentEventItemSchema),
  pagination: PaginationMetaSchema,
});

export const AdminSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export const AdminSearchItemSchema = z.object({
  id: z.string(),
  type: z.enum(["user", "feedback", "audit"]),
  title: z.string(),
  subtitle: z.string().nullable(),
  target: z.enum(["users", "feedback", "audit"]),
});

export const AdminSearchResponseSchema = z.object({
  items: z.array(AdminSearchItemSchema),
});

export type PlanTier = z.infer<typeof PlanTierSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserStatus = z.infer<typeof UserStatusSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type OkResponse = z.infer<typeof OkResponseSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type SessionProbeResponse = z.infer<typeof SessionProbeResponseSchema>;
export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type RefreshTokenInput = z.infer<typeof RefreshTokenInputSchema>;
export type LogoutInput = z.infer<typeof LogoutInputSchema>;
export type TokenPair = z.infer<typeof TokenPairSchema>;
export type AuthSession = z.infer<typeof AuthSessionSchema>;
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;
export type MfaStatusResponse = z.infer<typeof MfaStatusResponseSchema>;
export type MfaSetupResponse = z.infer<typeof MfaSetupResponseSchema>;
export type MfaVerifyInput = z.infer<typeof MfaVerifyInputSchema>;
export type MfaVerifyResponse = z.infer<typeof MfaVerifyResponseSchema>;
export type MfaDisableInput = z.infer<typeof MfaDisableInputSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;
export type AuthConfigResponse = z.infer<typeof AuthConfigResponseSchema>;
export type UpdateMeInput = z.infer<typeof UpdateMeInputSchema>;
export type MeResponse = z.infer<typeof MeResponseSchema>;
export type QuotaBucketStatus = z.infer<typeof QuotaBucketStatusSchema>;
export type QuotaSnapshotResponse = z.infer<typeof QuotaSnapshotResponseSchema>;
export type BillingCheckoutInput = z.infer<typeof BillingCheckoutInputSchema>;
export type AdminOverviewResponse = z.infer<typeof AdminOverviewResponseSchema>;
export type AdminSubscriptionStatus = z.infer<typeof AdminSubscriptionStatusSchema>;
export type AdminUserItem = z.infer<typeof AdminUserItemSchema>;
export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>;
export type AdminUsersListResponse = z.infer<typeof AdminUsersListResponseSchema>;
export type AdminUpdateUserPlanInput = z.infer<typeof AdminUpdateUserPlanInputSchema>;
export type AdminUpdateUserRoleInput = z.infer<typeof AdminUpdateUserRoleInputSchema>;
export type AdminUpdateUserStatusInput = z.infer<typeof AdminUpdateUserStatusInputSchema>;
export type AdminAuditLogItem = z.infer<typeof AdminAuditLogItemSchema>;
export type AdminAuditLogsQuery = z.infer<typeof AdminAuditLogsQuerySchema>;
export type AdminAuditLogsListResponse = z.infer<typeof AdminAuditLogsListResponseSchema>;
export type AdminQuotaOverrides = z.infer<typeof AdminQuotaOverridesSchema>;
export type AdminUpdateUserQuotaInput = z.infer<typeof AdminUpdateUserQuotaInputSchema>;
export type AdminUserCounts = z.infer<typeof AdminUserCountsSchema>;
export type AdminUserDetail = z.infer<typeof AdminUserDetailSchema>;
export type FeedbackType = z.infer<typeof FeedbackTypeSchema>;
export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>;
export type SubmitFeedbackInput = z.infer<typeof SubmitFeedbackInputSchema>;
export type SubmitFeedbackResponse = z.infer<typeof SubmitFeedbackResponseSchema>;
export type FeedbackItem = z.infer<typeof FeedbackItemSchema>;
export type AdminFeedbackQuery = z.infer<typeof AdminFeedbackQuerySchema>;
export type AdminFeedbackListResponse = z.infer<typeof AdminFeedbackListResponseSchema>;
export type AdminUpdateFeedbackInput = z.infer<typeof AdminUpdateFeedbackInputSchema>;
export type AdminSystemSettings = z.infer<typeof AdminSystemSettingsSchema>;
export type PublicConfigResponse = z.infer<typeof PublicConfigResponseSchema>;
export type AdminQueueSummary = z.infer<typeof AdminQueueSummarySchema>;
export type AdminQueueListResponse = z.infer<typeof AdminQueueListResponseSchema>;
export type AdminQueueJobDetail = z.infer<typeof AdminQueueJobDetailSchema>;
export type AdminQueueBulkRetryResponse = z.infer<typeof AdminQueueBulkRetryResponseSchema>;
export type AdminQueueJob = z.infer<typeof AdminQueueJobSchema>;
export type AdminQueueSnapshot = z.infer<typeof AdminQueueSnapshotSchema>;
export type AdminQueueRetryResponse = z.infer<typeof AdminQueueRetryResponseSchema>;
export type AdminMetricsQuery = z.infer<typeof AdminMetricsQuerySchema>;
export type AdminMetricsEventDefinition = z.infer<typeof AdminMetricsEventDefinitionSchema>;
export type AdminMetricsDailyPoint = z.infer<typeof AdminMetricsDailyPointSchema>;
export type AdminMetricsRetention = z.infer<typeof AdminMetricsRetentionSchema>;
export type AdminMetricsResponse = z.infer<typeof AdminMetricsResponseSchema>;
export type AdminAuthEventItem = z.infer<typeof AdminAuthEventItemSchema>;
export type AdminAuthEventsQuery = z.infer<typeof AdminAuthEventsQuerySchema>;
export type AdminAuthEventsListResponse = z.infer<typeof AdminAuthEventsListResponseSchema>;
export type AdminPaymentEventItem = z.infer<typeof AdminPaymentEventItemSchema>;
export type AdminPaymentEventsQuery = z.infer<typeof AdminPaymentEventsQuerySchema>;
export type AdminPaymentEventsListResponse = z.infer<typeof AdminPaymentEventsListResponseSchema>;
export type AdminSearchQuery = z.infer<typeof AdminSearchQuerySchema>;
export type AdminSearchItem = z.infer<typeof AdminSearchItemSchema>;
export type AdminSearchResponse = z.infer<typeof AdminSearchResponseSchema>;
