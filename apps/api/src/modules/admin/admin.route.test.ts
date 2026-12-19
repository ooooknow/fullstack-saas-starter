import Fastify, { type FastifyInstance } from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { describe, expect, it, vi } from "vitest";
import { registerAdminRoutes } from "./admin.route.js";
import type { AdminServiceApi } from "./admin.service.js";

function buildTestApp(service: AdminServiceApi): FastifyInstance {
  const app = Fastify().withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    return reply.status(status).send({ message: error instanceof Error ? error.message : "error" });
  });
  const authenticate = async (request: {
    headers: Record<string, unknown>;
    authUser?: unknown;
  }) => {
    const role = request.headers["x-role"];
    if (role === "USER" || role === "ADMIN") {
      request.authUser = {
        sub: role === "ADMIN" ? "u_admin" : "u_user",
        role,
        planTier: "PRO",
        jti: `j_${role}`,
        type: "access",
        exp: Math.floor(Date.now() / 1000) + 60,
        sv: 0,
        mfa: true,
      };
    }
  };
  registerAdminRoutes(app, { adminService: service, authenticate });
  return app;
}

function stubService(): AdminServiceApi {
  const now = new Date().toISOString();
  return {
    getOverview: vi.fn(async () => ({
      totals: {
        users: 1,
        activeUsers: 1,
        disabledUsers: 0,
        admins: 1,
        proUsers: 0,
        paymentEvents: 0,
        failedJobs: 0,
      },
      generatedAt: now,
    })),
    search: vi.fn(async () => ({
      items: [
        {
          id: "u_1",
          type: "user",
          title: "user@example.com",
          subtitle: "User",
          target: "users",
        },
      ],
    })),
    listQueues: vi.fn(async () => ({
      items: [{ name: "demo", waiting: 0, active: 0, completed: 0, failed: 0, paused: false }],
    })),
    updateUserPlan: vi.fn(async () => ({
      id: "u_1",
      email: "user@example.com",
      nickname: "User",
      role: "USER",
      status: "ACTIVE",
      planTier: "PRO",
      subscriptionStatus: null,
      lastLoginAt: null,
      createdAt: now,
    })),
  } as unknown as AdminServiceApi;
}

describe("admin generic routes", () => {
  it("returns overview for ADMIN and 403 for USER", async () => {
    const app = buildTestApp(stubService());
    const ok = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
      headers: { "x-role": "ADMIN" },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().totals.failedJobs).toBe(0);

    const forbidden = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
      headers: { "x-role": "USER" },
    });
    expect(forbidden.statusCode).toBe(403);
    await app.close();
  });

  it("lists queues and updates user plan through the service", async () => {
    const service = stubService();
    const app = buildTestApp(service);

    const queues = await app.inject({
      method: "GET",
      url: "/api/v1/admin/queues",
      headers: { "x-role": "ADMIN" },
    });
    expect(queues.statusCode).toBe(200);
    expect(queues.json().items[0].name).toBe("demo");

    const updated = await app.inject({
      method: "PATCH",
      url: "/api/v1/admin/users/u_1/plan",
      headers: { "x-role": "ADMIN" },
      payload: { planTier: "PRO" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().planTier).toBe("PRO");
    expect(service.updateUserPlan).toHaveBeenCalledOnce();
    await app.close();
  });

  it("searches users/feedback/audit through the aggregate endpoint", async () => {
    const app = buildTestApp(stubService());
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/search?q=user&limit=5",
      headers: { "x-role": "ADMIN" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().items[0]).toMatchObject({ type: "user", target: "users" });
    await app.close();
  });

  it("no longer exposes domain-specific contents routes", async () => {
    const app = buildTestApp(stubService());
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/contents",
      headers: { "x-role": "ADMIN" },
    });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
