# Full-Stack SaaS Starter — 项目总览（Project Overview）

> 最后校准：2026-12-12

## 1. 项目定位

`fullstack-saas-starter` 是 AI-Native 全栈 TypeScript SaaS Monorepo 启动母版（`pnpm + Turborepo`），内置 Fastify 5 + Drizzle ORM + BullMQ 6 + Vercel AI SDK 7 后端、Next.js 16 PC/H5 用户端、Vite 8 独立运营后台与多端共享契约包。

## 2. 技术栈与目录映射

| 模块 / 目录 | 技术栈与职责 | 端口 |
| :--- | :--- | :---: |
| `apps/api/` (`@starter/api`) | Node.js 22 + Fastify 5（垂直切片 `apps/api/src/modules/` + `apps/api/src/app.ts`）+ Drizzle ORM + BullMQ 6 + ioredis + Vercel AI SDK 7 + `jose` 双 Token | `4100` (`/docs`) |
| `apps/web/` (`@starter/web`) | Next.js 16 (App Router) + React 19 + TanStack Query v5 + Tailwind CSS 4（PC 桌面 + H5 移动端响应式） | `3100` |
| `apps/admin/` (`@starter/admin`) | Vite 8 + React 19 + Tailwind CSS 4 独立运营后台纯 SPA（零 SSR 耦合，禁止使用 `'use client'` 或 `next/*`） | `3101` |
| `packages/contract/` | `@starter/contract`：Zod 4 Schema 单一事实源（驱动 Fastify 路由校验、OpenAPI 与多端类型） | — |
| `packages/api-client/` | `@starter/api-client`：跨端 HTTP/SSE SDK（单飞 401 刷新锁 + 跨 chunk 安全 SSE 解析） | — |
| `packages/ui/` & `packages/i18n/` | Web / Admin 共享 UI 组件与中英词典 | — |
| `infra/docker-compose.yml` | PostgreSQL 17 (`pgvector`, `5437`) + Redis 7 (`6382`)，端口完全隔离 | `5437` / `6382` |
| `e2e/` | Playwright 确定性三端冒烟与双视口 E2E 测试 | — |

## 3. 核心高风险链路（改动必标 High Risk）

1. **认证、权限与租户隔离**：所有行级读写必须基于验签后的会话上下文校验资源归属（防 IDOR），严禁信任请求体传入的 `userId` / `tenantId`。
2. **配额与限流原子性**：限流与配额统一走 Redis Lua 原子脚本，禁止拆分为 `INCR + EXPIRE`。
3. **异步队列与优雅停机**：重 I/O / 长时间任务必须投递 BullMQ 异步队列并支持 `SIGTERM` 排空停机，严禁阻塞 API 请求事件循环。
4. **模型密钥与环境变量隔离**：LLM API Key、数据库凭证与签名密钥仅由服务端环境变量托管，严禁带 `NEXT_PUBLIC_` 前缀或写入代码/记忆。
