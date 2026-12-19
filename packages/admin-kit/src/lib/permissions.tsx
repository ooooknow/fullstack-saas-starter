import type { UserRole } from "@app/contract";
import type { ReactNode } from "react";
import { useAdminAuth } from "../providers/AdminAuthProvider.js";

export type AdminPermission =
  | "users.read"
  | "users.write"
  | "feedback.write"
  | "settings.write"
  | "queues.write"
  | "metrics.read"
  | "audit.read"
  | "security.read"
  | "payments.read";

const ALL_PERMISSIONS: AdminPermission[] = [
  "users.read",
  "users.write",
  "feedback.write",
  "settings.write",
  "queues.write",
  "metrics.read",
  "audit.read",
  "security.read",
  "payments.read",
];

export const ROLE_PERMISSIONS: Record<UserRole, AdminPermission[]> = {
  ADMIN: ALL_PERMISSIONS,
  USER: [],
};

export function usePermission() {
  const { user } = useAdminAuth();
  const permissions = user ? ROLE_PERMISSIONS[user.role] : [];
  return {
    permissions,
    can: (permission: AdminPermission) => permissions.includes(permission),
  };
}

export interface PermissionGateProps {
  permission: AdminPermission;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGate({ permission, children, fallback = null }: PermissionGateProps) {
  const { can } = usePermission();
  return can(permission) ? children : fallback;
}
