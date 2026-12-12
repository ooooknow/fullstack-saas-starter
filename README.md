# Full-Stack SaaS Starter (AI-Native TypeScript Monorepo Template)

> **一套专为 AI 辅助开发（Claude Code / Cursor / Codex）与长期副业产品打造的全栈 TypeScript Monorepo 母版**
>
> `Fastify 5 (垂直切片)` + `Drizzle ORM (零 Codegen)` + `Redis Lua 原子限流` + `BullMQ` + `Vercel AI SDK` + `Next.js 15 (PC + H5 响应式一体)` + `Vite React 19 (独立 Admin SPA)` + `Biome (20ms Lint/Format)` + `AGENTS.md`

---

## 目录全景

```text
fullstack-saas-starter/
├── apps/
│   ├── api/            # Fastify 5 + Drizzle (PG+pgvector) + Redis Lua + BullMQ + 显式 DI 垂直切片 (Port 4100)
│   ├── web/            # Next.js 15 + React 19 C 端 PC/H5 响应式一体 (Port 3100)
│   ├── admin/          # Vite + React 19 独立运营中后台 SPA，零 SSR 内存开销 (Port 3101)
│   └── mobile/         # App 扩展预留（出海 Expo RN / 国内 uni-app 选型指南）
├── packages/
│   ├── contract/       # ★ 唯一 Zod 契约与错误码源
│   ├── api-client/     # ★ 跨端 HTTP/SSE SDK（单飞 401 刷新锁 + 跨 chunk SSE 帧解析器）
│   ├── ui/             # Web 端（web + admin）共享基础组件
│   └── i18n/           # 中/英双语词典
├── infra/              # PostgreSQL 17 (pgvector) + Redis 7 Docker Compose
├── biome.json          # 毫秒级全仓 Lint + Format
└── AGENTS.md + .agents # 由 ai-template 一键生成的多栈 AI 协作规范
```

## 快速启动与验证

> 完整本地开发、环境变量配置、四层测试验收与 Docker/CI 生产发布指南：[docs/LOCAL-DEV-AND-DEPLOY.md](./docs/LOCAL-DEV-AND-DEPLOY.md)
> 商业化高复用能力演进与反哺清单（B1–B5 / 14 项，通往 `v1.0.0`）：[docs/TEMPLATE-EVOLUTION-BACKLOG.md](./docs/TEMPLATE-EVOLUTION-BACKLOG.md)

```bash
# 1. 复制本地配置并拉起隔离数据库 (:5437) 与 Redis (:6382)
cp .env.example .env
cp .env.test.example .env.test
pnpm infra:up

# 2. 安装依赖、静态门禁、全包构建与单测
pnpm install
pnpm lint        # Biome 毫秒级全仓规范检查
pnpm build       # 构建全部共享包 + API + Next.js standalone Web + Vite Admin
pnpm test        # 跑通 API 垂直切片与 api-client 单飞/SSE 单测

# 3. 推表并幂等灌入 FREE / PRO / ADMIN 三个本地测试角色
pnpm db:push
pnpm db:seed

# 4. 启动三端 dev 服务（API :4100 /docs, Web :3100, Admin :3101）
pnpm dev
```

## 生产容器化发布

```bash
cp .env.example .env.prod
docker compose --env-file .env.prod -f infra/docker-compose.prod.yml up -d --build
```
