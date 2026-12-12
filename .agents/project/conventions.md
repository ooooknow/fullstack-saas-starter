# Full-Stack SaaS Starter — 工程约定与验证命令（Conventions）

> 最后校准：2026-12-12

## 1. 常用开发、校验与数据库命令

| 场景 | 命令 | 说明 |
| :--- | :--- | :--- |
| 启动基础设施 | `pnpm infra:up` | 启动隔离 PostgreSQL (`5437`) + Redis (`6382`) |
| 全栈开发 | `pnpm dev` / `pnpm dev:api` / `pnpm dev:web` / `pnpm dev:admin` | Turborepo 并行或单应用启动 |
| 代码检查与格式化 | `pnpm lint` / `pnpm format` | 根目录 `biome.json`（`noExplicitAny: "error"`） |
| 类型检查 | `pnpm typecheck` | 全仓 Turborepo TypeScript 检查 |
| 单测与接口测试 | `pnpm test` | Vitest 单元测试与进程内接口测试 |
| E2E 冒烟测试 | `pnpm test:e2e` | Playwright 确定性 E2E |
| 数据库迁移与种子 | `pnpm db:generate` / `pnpm db:push` / `pnpm db:seed` | Drizzle ORM（生产禁止直推 `db:push`，必须 `db:generate` 评审） |
| AI 底座自检 | `pnpm ai:setup-adapters` / `pnpm check` | 派生工具入口 + 校验 Adapter 一致性与规则防漂移 |

## 2. 生成物禁手改清单

- `apps/web/.next/*`、`apps/*/dist/*`、`packages/*/dist/*`、`playwright-report/*`
- `pnpm-lock.yaml`（仅通过 `pnpm install` 更新）
- 任何由 `drizzle-kit generate` 生成的迁移快照元数据

## 3. 核心编码约定

- 统一使用 Biome 2（根目录 `biome.json`）替代 ESLint + Prettier，严禁引入 `as any` / `any`。
- 前后端共享 DTO 与校验一律先改 `packages/contract/`，再在 `apps/api/` 实现，最后在 `packages/api-client/` 与 `apps/web/` / `apps/admin/` 消费。
- `apps/admin/` 为纯 Vite React SPA，严禁使用 Next.js 专属 API 或 `'use client'` 指令。
- 所有外发 LLM 调用统一走服务端网关封装，带 `AbortSignal` 取消传播与脱敏结构化日志。
- **多语言零硬编码（已启用 `i18n` 严格门禁）**：`apps/web/` 与 `apps/admin/` 所有用户可见文案、按钮、Toast、表单校验提示及 `aria-label` 必须走 `packages/i18n/`（遵守 `.agents/skills/i18n-governance/SKILL.md`）；`packages/ui/` 通用组件严禁写死单一语言默认提示，须支持 `labels` props 覆盖。
- **语义主题零散色（已启用 `theme` 严格门禁）**：所有界面颜色统一在 `packages/ui/src/tokens.css` 定义 `:root` / `.dark` 变量并映射 Tailwind v4 语义 Token（遵守 `.agents/skills/theme-governance/SKILL.md`）；`packages/ui/`、`apps/web/`、`apps/admin/` 严禁硬编码 `bg-white` / `slate-*` / `gray-*` / `#hex`。
- **公网 SEO 与 AI 安全治理（已启用 `seo` + `ai-safety` 增强）**：Web 公开路由须配齐 `metadataBase`/OG、`robots.ts`、`sitemap.ts` 与路由级 `error.tsx`/`global-error.tsx`/`not-found.tsx`，Admin 强制 `noindex`；LLM 调用须遵守 `.agents/skills/ai-safety-governance/SKILL.md`（Prompt 隔离、Zod 结构化输出校验、Token 上限与断连止损）；后端强制安全响应头（`@fastify/helmet`）、认证入口 IP 防爆破限流与生产关闭 `/docs`。
