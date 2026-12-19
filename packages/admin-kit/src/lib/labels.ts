import type { PlanTier, UserRole, UserStatus } from "@app/contract";
import type { MessageKey } from "@app/i18n";

export const USER_STATUS_KEY: Record<UserStatus, MessageKey> = {
  ACTIVE: "userStatus.ACTIVE",
  DISABLED: "userStatus.DISABLED",
  DELETED: "userStatus.DELETED",
};

export const USER_STATUS_VARIANT: Record<UserStatus, "success" | "warning" | "danger"> = {
  ACTIVE: "success",
  DISABLED: "warning",
  DELETED: "danger",
};

export const USER_ROLE_KEY: Record<UserRole, MessageKey> = {
  ADMIN: "adminUsers.roleAdmin",
  USER: "adminUsers.roleUser",
};

export const PLAN_KEY: Record<PlanTier, MessageKey> = {
  FREE: "pricing.freeName",
  PRO: "pricing.proName",
};

export const QUOTA_SCOPE_KEY = {
  api_action: "adminUserDetail.scope.api_action",
} as const satisfies Record<string, MessageKey>;
