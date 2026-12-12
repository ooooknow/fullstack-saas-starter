---
name: nodejs-fastify-nestjs-skill
description: Use when developing, refactoring, or reviewing Node.js TypeScript backend services (Fastify, NestJS, Prisma/Drizzle, BullMQ). Enforces event-loop safety, layered architecture, schema validation, transaction boundaries, and graceful shutdown.
metadata:
  applicable_flavors: "backend-node,fullstack"
---

# Node.js (Fastify / NestJS + TypeScript) 生产后端规范

## 1. 事件循环防阻塞红线（Event Loop Safety）

1. **严禁在请求热路径执行同步 I/O 或重 CPU 运算**：
   - 禁止 `fs.readFileSync`、`crypto.pbkdf2Sync`（密码哈希必须用异步 `bcrypt.hash` / `argon2.hash`）、超长灾难性回溯正则或大 Buffer 同步转码（如同步 PDF/Office 解析）。
   - 耗时 > 500ms 的文件解析、批量导入导出、多步 AI 生成一律投递 **BullMQ 异步队列** 由独立 Worker 消费。
2. **文件上传流式有界处理**：`@fastify/multipart` 或流式上传必须显式设置 `limits: { fileSize, files }`，直接通过 `pipeline` 流式转存 OSS/S3，严禁无上限读入单个内存 `Buffer` 导致进程 OOM。
3. **禁止未捕获悬浮 Promise**：禁止在路由返回前遗留未 `await` 且无 `.catch()` 的后台异步调用；使用 TypeScript ESLint `no-floating-promises` 强制拦截。

## 2. 清晰三层职责与反过度设计

- **Route / Controller 层**：仅负责 HTTP 协议适配、Zod / TypeBox / DTO 入参与响应 Schema 校验、从鉴权上下文提取 `userId / tenantId`、映射 HTTP 状态码；**严禁在此层直接写 ORM 查询（`db.select` / `prisma.xxx`）或复杂业务分支**。
- **Service 层**：纯粹领域逻辑与事务编排（`db.transaction` / `prisma.$transaction`），不依赖 `FastifyRequest / FastifyReply` 对象，便于 CLI / BullMQ Worker / 单元测试直接复用。
- **Repository / Data 层**（复杂查询时抽离）：封装原生 SQL、分页游标与多租户强制过滤条件（`where: { tenantId }`）。
- **反过度设计**：在 Fastify 生态优先采用原生 `fastify-plugin` 模块化装配或显式构造函数传参（便于 `buildApp()` + `app.inject()` 零端口极速测试），勿为简单 CRUD 强套重型反射装饰器容器。

## 3. 错误治理、可观测性与优雅停机

1. **统一错误信封与 `X-Request-ID`**：
   - 注册全局 `setErrorHandler`：业务可预期异常（继承 `AppError(code, statusCode, message)`）返回语义状态码（400/401/403/404/409/422/429）；未知 500 异常只记录完整堆栈到结构化 JSON 日志（Pino），向客户端隐藏内部 SQL 与堆栈细节。
   - 每个请求生成或透传 `x-request-id`，日志上下文自动携带 `{ reqId, userId, tenantId, latencyMs }`。
2. **数据库与外部调用超时预算**：
   - 调外部 HTTP / LLM 接口必须传 `AbortSignal.timeout(ms)`；
   - `db.transaction` / `prisma.$transaction(fn, { maxWait: 3000, timeout: 8000 })` 严禁在数据库事务块内发起慢速外部 RPC / LLM 请求（会耗尽连接池引发雪崩！）；Drizzle 迁移仅通过 `drizzle-kit generate` 入库，严禁生产直跑 `db:push`。
3. **SIGTERM / SIGINT 优雅停机（Graceful Shutdown）**：
   - 监听 `SIGTERM` → 先 `await app.close()` 拒收新流量并排空进行中请求 → `await worker.close()` 等待当前消费 Job 落盘 → 最后关闭数据库连接池（Drizzle/pg/Prisma）与 Redis 连接退出，保障容器滚动发布零丢单。

## 参考

- `references/production-hardening.md` — 原子配额 Lua、租户边界、分页、队列停机、存储 Port。
