import type { FastifyRequest, preHandlerHookHandler } from "fastify";
import type { AppEnv } from "../config/env.js";
import { AppError } from "./errors.js";

/** 简历演示账号：由 db:seed 幂等预置，DEMO_MODE 下可免密进入且数据只读 */
export const DEMO_USER_ID = "usr_demo_001";
export const DEMO_USER_EMAIL = "demo@starter.local";

/**
 * 演示数据只读守卫：DEMO_MODE 开启时，演示账号的任何删除/破坏性操作直接 403，
 * 避免面试官或公网访客把预置学习资料清空。
 */
export function createDemoReadonlyGuard(env: AppEnv): preHandlerHookHandler | undefined {
  if (env.DEMO_MODE !== "true") return undefined;

  return async (request: FastifyRequest) => {
    if (request.authUser?.sub === DEMO_USER_ID) {
      throw new AppError(
        403,
        "DEMO_READONLY",
        "Demo account is read-only. Sign up for a free account to manage your own data.",
      );
    }
  };
}
