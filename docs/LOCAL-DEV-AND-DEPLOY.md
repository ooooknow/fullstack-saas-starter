# Full-Stack SaaS Starter 本地开发、环境配置、测试验收与生产发布手册

> **适用人群**：基于本母版克隆开启新副业 / 新 SaaS 项目时的标准初始化、本地开发、四层测试验收与 Docker 生产发布指南。

---

## 一、 基于母版创建新项目的 3 步改名清单

1. 将全局包前缀 `@starter/` 批量替换为 `@<your-app>/`；
2. 修改 `infra/docker-compose.yml` 中的容器名与宿主机端口，避免与本机其他项目冲突；
3. 按业务更新 `.agents/project/project-overview.md` 与 `.agents/project/testing-env.md`。

---

## 二、 首次拉取：5 分钟一键跑通本地开发环境

```bash
cp .env.example .env
cp .env.test.example .env.test
pnpm install
pnpm infra:up     # 启动隔离 PostgreSQL (:5437) + Redis (:6382)
pnpm db:push      # Drizzle 推表
pnpm db:seed      # 幂等写入 FREE / PRO / ADMIN 三个本地测试角色
pnpm build        # 编译共享包与三端产物
```

---

## 三、 日常 `dev` 启动与端口表

```bash
# 三端并行启动
pnpm dev

# 或分终端按需启动
pnpm dev:api      # Fastify 5 API → http://localhost:4100 （Scalar 文档：/docs）
pnpm dev:web      # Next.js 16 + Tailwind 4 PC+H5 → http://localhost:3100
pnpm dev:admin    # Vite 8 Admin SPA → http://localhost:3101
```

> 浏览器本地联调请统一使用 `http://localhost:4100`（与 `localhost:3100` / `localhost:3101` 同站），确保 `HttpOnly; SameSite=Lax` Cookie 跨刷新持续生效。

---

## 四、 四层测试与浏览器 MCP 验收

- **L1/L2**：`pnpm lint && pnpm test`
- **L3（Playwright CI 回归）**：三端启动后执行 `pnpm test:e2e`（首次需 `pnpm exec playwright install chromium`）
- **L4（Playwright MCP 交互验收）**：运行 `/dev-qa-verify` 或委派 `qa-verifier`，自动按 `.agents/project/testing-env.md` 核验 Console / Network / PC & H5 双视口。

---

## 五、 生产发布与 Docker 容器化部署

```bash
# 1. 服务器配置生产环境文件（严禁提交 Git）
cp .env.example .env.prod

# 2. 一键构建并启动生产编排（PG + Redis + API + Next.js standalone Web + Nginx Admin）
docker compose --env-file .env.prod -f infra/docker-compose.prod.yml up -d --build
```

- 反向代理（Nginx/Caddy）转发 SSE 接口时务必设置 `proxy_buffering off; proxy_cache off;`。
- 生产数据库变更推荐使用 `pnpm db:generate` 生成 SQL 迁移文件并经人工复核后执行。
