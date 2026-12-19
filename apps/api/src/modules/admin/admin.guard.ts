import type { UserRole, UserStatus } from "@app/contract";
import { AppError } from "../../shared/errors.js";

export interface AdminTargetUser {
  id: string;
  role: UserRole;
  status: UserStatus;
}

export function assertCanChangeRole(params: {
  actorId: string;
  target: AdminTargetUser;
  nextRole: UserRole;
  activeAdminCount: number;
}): void {
  if (params.target.id === params.actorId) {
    throw new AppError(409, "CANNOT_CHANGE_OWN_ROLE", "You cannot change your own admin role");
  }
  if (
    params.target.role === "ADMIN" &&
    params.nextRole === "USER" &&
    params.activeAdminCount <= 1
  ) {
    throw new AppError(409, "LAST_ADMIN_PROTECTED", "At least one active admin must remain");
  }
}

export function assertCanChangeStatus(params: {
  actorId: string;
  target: AdminTargetUser;
  nextStatus: UserStatus;
  activeAdminCount: number;
}): void {
  if (params.target.id === params.actorId) {
    throw new AppError(409, "CANNOT_CHANGE_OWN_STATUS", "You cannot disable your own account");
  }
  if (
    params.target.role === "ADMIN" &&
    params.nextStatus !== "ACTIVE" &&
    params.activeAdminCount <= 1
  ) {
    throw new AppError(409, "LAST_ADMIN_PROTECTED", "At least one active admin must remain");
  }
}
