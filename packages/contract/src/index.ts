import { z } from "zod";

export const PlanTierSchema = z.enum(["FREE", "PRO"]);
export const UserRoleSchema = z.enum(["USER", "ADMIN"]);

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
  role: UserRoleSchema,
  planTier: PlanTierSchema,
  createdAt: z.string(),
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

export type PlanTier = z.infer<typeof PlanTierSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type OkResponse = z.infer<typeof OkResponseSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type RefreshTokenInput = z.infer<typeof RefreshTokenInputSchema>;
export type LogoutInput = z.infer<typeof LogoutInputSchema>;
export type TokenPair = z.infer<typeof TokenPairSchema>;
export type AuthSession = z.infer<typeof AuthSessionSchema>;
export type MeResponse = z.infer<typeof MeResponseSchema>;
export type QuotaBucketStatus = z.infer<typeof QuotaBucketStatusSchema>;
export type QuotaSnapshotResponse = z.infer<typeof QuotaSnapshotResponseSchema>;
export type BillingCheckoutInput = z.infer<typeof BillingCheckoutInputSchema>;
