# Full-Stack SaaS Starter 商业化能力演进与反哺清单（Backlog）

> **定位**：本仓采用 **“以战养模板”** 演进策略——先在业务项目中真刀真枪开发并经受测试/压测验证，再按严格剥离红线将 **100% 领域无关的商业 SaaS 高复用能力（后端底座 + 用户端通用 UI 框架 + Admin 全栈管理后台 + 生产上线安全与部署包）** 分 5 批（`B1–B5`，共 18 项）回流沉淀到本母版。

## 当前基线（v0.4.0｜2026-12-12 已完成 B1 + B2 回流）已具备
- Monorepo（pnpm + Turborepo 2.11 + Biome 2.6 + `AGENTS.md` + 18 个 `dev-*` 技能 + 8 个 Subagent）
- 共享包：`@app/contract`（Zod 4）、`@app/api-client`（单飞 401 锁 + GET/POST SSE 跨 chunk 帧解析 + Cookie 凭证）、`@app/ui`（商业级组合组件套件：`Button`/`Input`/`Textarea`/`FormField`/`Modal`/`ConfirmDialog`/`Toast`/`Skeleton`/`EmptyState`/`ErrorState`/`Tabs`/`DataTable`/`AppShell`）、`@app/i18n`
- 服务端：`Fastify 5.12` + `fastify-type-provider-zod@7` + Drizzle `0.45` + BullMQ `6` + Stripe `23` + 双 Token 认证切片（Cookie/Bearer + Redis `jti` 黑名单）+ 声明式 `createRequireQuotaHook` / `requireRole` / 分页工具 + Local/S3 `StorageProvider` Port + Vercel AI SDK v7 多模型网关 + SSRF 安全抓取器 `safe-fetch.ts` + BullMQ 队列/Worker 工厂 + Redis Pub/Sub SSE 响应器
- 前端与发布：Next.js 16.5 PC+H5（含 `/login`、`/register`、`/dashboard`、`AuthProvider` + TanStack Query v5）+ Tailwind CSS v4、Vite 8 Admin SPA 壳 + `@tailwindcss/vite`、Vitest 5、Playwright 1.66 双视口骨架、3 个多阶段生产 `Dockerfile`、`docker-compose.prod.yml`、GitHub Actions CI

---

## 分批反哺升级进度表（目标：达到 v1.0.0 商业开箱即用基线）

| 批次 | ID | 状态 | 模块位置 | 反哺内容（通用复用能力） | 验收标准 |
| :---: | :---: | :---: | :--- | :--- | :--- |
| **B1** | `B1.1` | `[x]` | `apps/api/src/modules/auth/` | 完整双 Token 认证切片（register/login/refresh/logout/me + `auth.guard.ts` + Cookie/Bearer 双模式 + Redis `jti` 吊销） | Vitest 覆盖注册/登录/轮换/吊销/401 |
| **B1** | `B1.2` | `[x]` | `apps/api/src/shared/` | `createRequireQuotaHook`、`requireRole("ADMIN")` 路由守卫 + 统一分页工具 `pagination.ts` | 单测覆盖 403/429 与分页边界 |
| **B1** | `B1.3` | `[x]` | `apps/api/src/shared/storage/` | `StorageProvider` Port（Local Disk dev + S3/R2 prod + 文件大小与 MIME 校验） | 环境变量切换存储实现零业务改动 |
| **B1** | `B1.4` | `[x]` | `apps/api/src/shared/llm-gateway.ts` | Vercel AI SDK v7 多模型统一网关（超时预算 + 主备降级 + 结构化 Token 日志） | 主模型失败自动降级单测通过 |
| **B2** | `B2.1` | `[x]` | `apps/api/src/shared/safe-fetch.ts` | SSRF 安全 URL 抓取器（拦截私网/回环/元数据 IP + 重定向逐跳校验 + 响应体上限） | 私网地址与重定向绕过全部拒绝单测通过 |
| **B2** | `B2.2` | `[x]` | `apps/api/src/shared/{queue-factory,sse}.ts` | BullMQ 队列/Worker 工厂（退避重试/并发上限/`SIGTERM` 优雅停机）+ SSE 通用响应器（心跳 + 断连清理） | 队列与 SSE 单测全绿 |
| **B2** | `B2.3` | `[x]` | `packages/ui/src/` | 商业级高复用 UI 套件（`Input`/`Textarea`/`FormField`/`Modal`/`ConfirmDialog`/`Toast`/`Skeleton`/`EmptyState`/`ErrorState`/`Tabs`/`DataTable`/`AppShell`） | Web + Admin 共用，严格无布尔爆炸 |
| **B2** | `B2.4` | `[x]` | `apps/web/src/` | 通用登录/注册页、`/dashboard` 受保护布局、`AuthProvider` + TanStack Query v5 + 单飞 401 刷新接线 | 双仓全量构建与单测通过 |
| **B3** | `B3.1` | `🟡` | `apps/api/src/shared/` + `apps/web/src/hooks/` | 后端通用流式 SSE 启动器（`startSseResponse`）+ 订阅防竞态（`checkTerminalAfterSubscribe`）+ 前端 `useSseStream` Hook（已同步；通用 Markdown 对话面板按需接入） | 首字流式渲染且支持一键中止与服务端止损 |
| **B3** | `B3.2` | `[x]` | `packages/ui/src/` + `apps/web/src/` | 用户端通用 UI 框架升级：Tailwind v4 统一 Design Tokens + `lucide-react` 图标体系 + 可折叠侧边栏 `AppSidebarLayout` + `ProgressBar` + `/dashboard` 壳升级（配额进度条 + 用户菜单 + 升级 Pro 入口） | PC & H5 双视口无溢出；Web 与 Admin 共享同一套 Token 与侧边栏 |
| **B4** | `B4.1` | `🟡` | `apps/api/src/shared/ip-rate-limiter.ts` + `modules/billing/` + `apps/web/` | Redis Lua 原子 IP 限流中间件（已同步）+ Stripe 完整适配器（Checkout + Portal + 子作用域 Raw Body HMAC 幂等 Webhook）+ `/pricing` & `/profile` 模板（待业务层按需补齐） | IP 限流返 `429`，重放同一 Webhook 两次 0 重复记录；双视口通过 |
| **B4** | `B4.2` | `[x]` | `apps/api/src/modules/admin/` + `apps/admin/` | 完整可实跑的 Vite 8 Admin 全栈运营后台框架（复用 `@app/ui`：管理员登录、KPI 概览、用户与套餐管理、支付幂等日志、BullMQ 队列监控与重试、审计/安全/指标/设置/反馈） | `admin@starter.local` 实测 8+ 视图 0 报错；`lint/typecheck/build/check` 通过 |
| **B4** | `B4.3` | `[ ]` | `apps/web/src/app/page.tsx` + `components/landing/` | 高转化通用 SaaS 官网 Landing 模板（顶栏导航 / Hero / 核心能力展示 / 信任背书 / 用户口碑 / 定价 CTA / 页脚，100% 领域无关） | PC & H5 双视口视觉走查通过、0 业务耦合 |
| **B4** | `B4.4` | `[x]` | `apps/api/src/` | 生产安全加固基线（`trustProxy` 白名单校验 + `@fastify/helmet` + `COOKIE_DOMAIN` + 生产强密钥启动拒止 `assertProductionSafety` + 原子 Refresh 轮换 `claimOnce` + 全局每日 LLM 预算熔断器 `llm-budget.ts`） | 单测覆盖弱密钥拒止、预算熔断与安全响应头 |
| **B5** | `B5.1` | `[x]` | `e2e/` + `scripts/` | Playwright `auth.setup.ts`（按槽位拆分 `storageState` 防原子刷新重放）+ Chromium `mobile-h5` 仿真 + `smoke.spec.ts` 匿名探针守卫 + `scripts/bench.mjs` 接口压测模板 | `pnpm test:e2e` 双视口与压测模板就位 |
| **B5** | `B5.2` | `[x]` | `infra/` | 生产 Docker 镜像与 CI 实测调优回流（`pnpm deploy --legacy`、`packages/contract` 打包、`/app/.uploads` 非 root 权限、`.dockerignore`、`/health/ready` 探针） | `docker compose prod build` 与非 root 规范对齐 |
| **B5** | `B5.3` | `[ ]` | 仓库发布 | 更新文档与能力矩阵，打 `v1.0.0` 正式商业母版 Tag | 10 分钟克隆启动任意新副业 SaaS |
| **B5** | `B5.4` | `[x]` | `apps/api/src/db/` + `infra/` + `.github/` | 生产上线部署包：`db/migrate.ts` 版本化 SQL 迁移 + `/health/ready` 探活 + `Caddyfile` / `nginx.conf`（SSE 零缓冲）+ `scripts/backup-pg.sh` + `.github/workflows/deploy.yml` | 迁移、就绪探针与反代配置检验全绿，直接上线生产 |

---

## 严禁混入本母版的内容
- 任何特定行业表结构或业务算法（如学习空间、闪卡、FSRS、测验题库、医药/电商专属业务字段）；
- 任何真实生产密钥、域名或个人数据。
