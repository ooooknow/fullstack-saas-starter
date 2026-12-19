import type { PaginationMeta, PaginationQuery } from "@app/contract";
import type { FastifyInstance, FastifyReply, FastifyRequest, preHandlerHookHandler } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppDatabase } from "../../db/client.js";
import { AppError } from "../../shared/errors.js";
import { buildPaginatedResult, escapeLike, getPaginationOffset } from "../../shared/pagination.js";
import { requireRole } from "../auth/auth.guard.js";
import { type AdminAuditContext, recordAdminAudit } from "./admin-audit.js";

export interface AdminResourceListQuery extends PaginationQuery {
  search?: string;
}

export interface AdminResourceRepository<TEntity, TCreate, TUpdate> {
  list(params: { limit: number; offset: number; search?: string }): Promise<{
    items: TEntity[];
    total: number;
  }>;
  findById(id: string): Promise<TEntity | null>;
  create(input: TCreate): Promise<TEntity>;
  update(id: string, input: TUpdate): Promise<TEntity | null>;
  remove(id: string): Promise<boolean>;
}

export interface AdminResourceServiceDeps<TEntity, TCreate, TUpdate> {
  db: AppDatabase;
  repository: AdminResourceRepository<TEntity, TCreate, TUpdate>;
  resource: string;
  getActorEmail: (actorId: string) => Promise<string>;
}

export class AdminResourceService<TEntity extends { id: string }, TCreate, TUpdate> {
  constructor(private readonly deps: AdminResourceServiceDeps<TEntity, TCreate, TUpdate>) {}

  async list(
    query: AdminResourceListQuery,
  ): Promise<{ items: TEntity[]; pagination: PaginationMeta }> {
    const { limit, offset } = getPaginationOffset(query);
    const result = await this.deps.repository.list({
      limit,
      offset,
      search: query.search?.trim() ? escapeLike(query.search.trim()) : undefined,
    });
    return buildPaginatedResult({
      items: result.items,
      total: result.total,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async get(id: string): Promise<TEntity> {
    const entity = await this.deps.repository.findById(id);
    if (!entity) throw new AppError(404, "NOT_FOUND", `${this.deps.resource} not found`);
    return entity;
  }

  async create(actorId: string, input: TCreate, audit: AdminAuditContext): Promise<TEntity> {
    const entity = await this.deps.repository.create(input);
    await this.recordAudit(actorId, audit, "CREATED", entity.id, {});
    return entity;
  }

  async update(
    actorId: string,
    id: string,
    input: TUpdate,
    audit: AdminAuditContext,
  ): Promise<TEntity> {
    const entity = await this.deps.repository.update(id, input);
    if (!entity) throw new AppError(404, "NOT_FOUND", `${this.deps.resource} not found`);
    await this.recordAudit(actorId, audit, "UPDATED", id, {});
    return entity;
  }

  async remove(actorId: string, id: string, audit: AdminAuditContext): Promise<void> {
    const removed = await this.deps.repository.remove(id);
    if (!removed) throw new AppError(404, "NOT_FOUND", `${this.deps.resource} not found`);
    await this.recordAudit(actorId, audit, "DELETED", id, {});
  }

  private async recordAudit(
    actorId: string,
    audit: AdminAuditContext,
    action: "CREATED" | "UPDATED" | "DELETED",
    targetId: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    await recordAdminAudit(
      this.deps.db,
      { ...audit, actorId },
      {
        actorEmail: await this.deps.getActorEmail(actorId),
        action: `${this.deps.resource.toUpperCase()}_${action}`,
        targetType: this.deps.resource,
        targetId,
        metadata,
      },
    );
  }
}

export interface AdminResourceRouteSchemas<TEntity, TCreate, TUpdate> {
  item: z.ZodType<TEntity>;
  create: z.ZodType<TCreate>;
  update: z.ZodType<TUpdate>;
}

function toAuditContext(request: FastifyRequest): AdminAuditContext {
  if (!request.authUser) throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  return {
    actorId: request.authUser.sub,
    requestId: request.id,
    ip: request.ip,
    userAgent:
      typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"] : undefined,
  };
}

/** 通用 Admin Resource 路由模板：RBAC + Zod + 分页 + 审计。 */
export function registerAdminResourceRoutes<TEntity extends { id: string }, TCreate, TUpdate>(
  app: FastifyInstance,
  deps: {
    basePath: string;
    resource: string;
    service: AdminResourceService<TEntity, TCreate, TUpdate>;
    schemas: AdminResourceRouteSchemas<TEntity, TCreate, TUpdate>;
    authenticate: preHandlerHookHandler;
  },
): void {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const guard = [deps.authenticate, requireRole("ADMIN")];
  const idParams = z.object({ id: z.string().min(1).max(64) });
  const listQuery = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().max(255).optional(),
  });
  const listResponse = z.object({
    items: z.array(deps.schemas.item),
    pagination: z.object({
      page: z.number().int().min(1),
      pageSize: z.number().int().min(1),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
      hasNext: z.boolean(),
    }),
  });

  // Fastify 的泛型路由推断无法在动态 Zod schema 下保持 TEntity/TCreate 关联；
  // 这里保留类型化 Service，路由 handler 仅做最小 cast。
  const listHandler = async (request: FastifyRequest, reply: FastifyReply) =>
    reply.send(await deps.service.list(request.query as AdminResourceListQuery));
  const getHandler = async (request: FastifyRequest, reply: FastifyReply) =>
    reply.send(await deps.service.get((request.params as { id: string }).id));
  const createHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const audit = toAuditContext(request);
    const created = await deps.service.create(audit.actorId, request.body as TCreate, audit);
    return reply.status(201).send(created);
  };
  const updateHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const audit = toAuditContext(request);
    return reply.send(
      await deps.service.update(
        audit.actorId,
        (request.params as { id: string }).id,
        request.body as TUpdate,
        audit,
      ),
    );
  };
  const removeHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const audit = toAuditContext(request);
    await deps.service.remove(audit.actorId, (request.params as { id: string }).id, audit);
    return reply.status(204).send();
  };

  typed.get(
    deps.basePath,
    { preHandler: guard, schema: { querystring: listQuery, response: { 200: listResponse } } },
    listHandler as never,
  );
  typed.get(
    `${deps.basePath}/:id`,
    { preHandler: guard, schema: { params: idParams, response: { 200: deps.schemas.item } } },
    getHandler as never,
  );
  typed.post(
    deps.basePath,
    {
      preHandler: guard,
      schema: { body: deps.schemas.create, response: { 201: deps.schemas.item } },
    },
    createHandler as never,
  );
  typed.patch(
    `${deps.basePath}/:id`,
    {
      preHandler: guard,
      schema: { params: idParams, body: deps.schemas.update, response: { 200: deps.schemas.item } },
    },
    updateHandler as never,
  );
  typed.delete(
    `${deps.basePath}/:id`,
    { preHandler: guard, schema: { params: idParams } },
    removeHandler as never,
  );
}
