# 测试环境、接口调试与测试账号地图（fullstack-saas-starter）

> 本文件入 Git，作为 AI 与开发者跨会话测试的**唯一非敏感事实源**。
> **安全红线**：严禁在本文件或 `.agents/memory/` 写入真实生产密码或 API Key；本地开发测试密码统一维护在 `.env.test`（已加入 `.gitignore`）。

---

## 1. 本地服务与调试入口

| 服务 | 本地地址 | 端口 | 健康检查 / 文档入口 | 启动命令 |
| :--- | :--- | :---: | :--- | :--- |
| **API 后端 (`@starter/api`)** | `http://127.0.0.1:4100` | `4100` | `GET /api/v1/health` · `/docs` | `pnpm dev:api` |
| **Web 用户端 PC+H5 (`@starter/web`)** | `http://localhost:3100` | `3100` | `/` | `pnpm dev:web` |
| **Admin 独立后台 (`@starter/admin`)** | `http://localhost:3101` | `3101` | `/` | `pnpm dev:admin` |
| **PostgreSQL / Redis** | `127.0.0.1` | `5437` / `6382` | `pnpm infra:up` | `docker compose -f infra/docker-compose.yml up -d --wait` |

---

## 2. 幂等测试数据准备（Seed & Reset）

```bash
# 1. 准备测试环境变量（仅本地，不入 Git）
cp .env.example .env
cp .env.test.example .env.test

# 2. 启动隔离数据库与 Redis，推表并幂等灌入 3 个本地测试角色
pnpm infra:up
pnpm db:push
pnpm db:seed
```

---

## 3. 本地固定测试角色矩阵（Dev / Test Only）

| 角色标识 | 固定测试邮箱 | 角色 / 套餐 | 密码环境变量（`.env.test`） | 典型测试场景 |
| :--- | :--- | :--- | :--- | :--- |
| `FREE_USER` | `free@starter.local` | `USER` / `FREE` | `TEST_FREE_PASSWORD` | 登录注册、免费配额超限 `429`、水平越权拦截 |
| `PRO_USER` | `pro@starter.local` | `USER` / `PRO` | `TEST_PRO_PASSWORD` | 付费免限流验证、跨用户隔离对比 |
| `ADMIN_USER` | `admin@starter.local` | `ADMIN` / `PRO` | `TEST_ADMIN_PASSWORD` | Vite Admin 后台访问、运营审计与 RBAC 鉴权 |

---

## 4. 四层测试与浏览器 MCP 验收命令

- **L1/L2 单测与接口集成**：`pnpm test`
- **L3 Playwright 确定性 E2E**：`pnpm test:e2e`（登录态缓存目录 `e2e/.auth/`，已 `.gitignore`）
- **L4 Playwright MCP 交互式页面验收**：运行 `/dev-test`（`verify` 模式）或委派 `qa-verifier`（自动查 Console + Network + PC `1440x900` & H5 `390x844` 双视口）
