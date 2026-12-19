import type { preHandlerHookHandler } from "fastify";
import { AppError } from "../../shared/errors.js";
import type { MfaService } from "./mfa.service.js";

/** Admin 敏感写操作：必须先启用 MFA，且在近期完成一次验证 */
export function createRequireRecentMfa(mfaService: MfaService): preHandlerHookHandler {
  return async (request) => {
    if (!request.authUser) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const userId = request.authUser.sub;
    if (!(await mfaService.isEnabled(userId))) {
      throw new AppError(403, "MFA_SETUP_REQUIRED", "Enable MFA before sensitive operations");
    }
    if (!(await mfaService.isRecentlyVerified(userId))) {
      // 403 而非 401：避免客户端把“需要 step-up 验证”误判为会话过期而刷新/登出
      throw new AppError(403, "MFA_REQUIRED", "Verify MFA again before this operation");
    }
  };
}
