import { z } from "zod";

export const PlanTierSchema = z.enum(["FREE", "PRO"]);
export const UserRoleSchema = z.enum(["USER", "ADMIN"]);

export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  requestId: z.string().optional(),
});

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
});

export const UserProfileSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  nickname: z.string(),
  role: UserRoleSchema,
  planTier: PlanTierSchema,
  createdAt: z.string(),
});

export const RegisterInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
  nickname: z.string().min(1).max(64).optional(),
});

export const LoginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
});

export const RefreshTokenInputSchema = z.object({
  refreshToken: z.string().min(16),
});

export const AuthSessionSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresInSeconds: z.number().int().positive(),
  user: UserProfileSchema,
});

export const BillingCheckoutInputSchema = z.object({
  priceId: z.string().min(1),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
});

export type PlanTier = z.infer<typeof PlanTierSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type AuthSession = z.infer<typeof AuthSessionSchema>;
export type BillingCheckoutInput = z.infer<typeof BillingCheckoutInputSchema>;
