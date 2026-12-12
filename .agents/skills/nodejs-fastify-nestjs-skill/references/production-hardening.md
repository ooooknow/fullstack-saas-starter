# Node 后端生产硬化模式

> 适用于 Fastify / NestJS + TypeScript 的 SaaS API。所有模式都要求可测试、可降级、可观测。

## 1. 原子配额（Redis Lua）

`INCR` + `EXPIRE` 分两步会产生竞态：第一次 INCR 后进程崩溃，Key 永不过期。用单脚本完成：

```lua
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))
end
local ttl = redis.call("TTL", KEYS[1])
if ttl < 0 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))
  ttl = tonumber(ARGV[2])
end
return { current <= tonumber(ARGV[1]) and 1 or 0, current, ttl }
```

接入为前置钩子：超限返回 `429` + `Retry-After`；并发 20 次必须零超卖。

## 2. 身份与租户边界

- `userId` / `tenantId` 一律取自验签后的凭证，**禁止信任 body/query**。
- 行级查询固定 `and(eq(id), eq(ownerId))`；越权返回 `404` 而非 `403`，不泄露存在性。
- 角色校验用声明式守卫（`requireRole("ADMIN")`），不要散落 if。
- Webhook / 队列消费者同样要重建租户上下文，不继承 HTTP 层。

## 3. 分页

- 入参：`page ≥1`、`pageSize 1–100`，默认 20；用 schema 强校验。
- 返回统一 `{ items, page, pageSize, total, totalPages, hasNext }`。
- 深分页用游标（`createdAt + id`），不要 `OFFSET` 扫百万行。

## 4. 队列与优雅停机

- 统一 Job 选项：`attempts: 3`、指数退避、完成/失败保留上限。
- Worker 设置并发上限，禁止无界并发压垮下游。
- 收到 `SIGTERM`：停止接收新任务 → 等待在途任务 → 关闭 Redis/DB 连接；超时强制退出。
- 任务必须幂等：用业务唯一键防重复消费。

## 5. 存储 Port

- 业务只依赖 `StorageProvider` 接口：`putObject/getObject/deleteObject`。
- 实现可切 Local / S3 / R2；切换只改环境变量，不改业务。
- 上传校验：大小上限（如 20MB）、MIME 白名单、文件名不参与路径拼接。
- 返回不可猜测 key，下载走鉴权或短时签名 URL。

## 6. 支付 / 订阅 Webhook 幂等与状态机

- **验签与原始 Body**：Stripe 等 Webhook 必须保留原始 `rawBody` 验签，严禁解析 JSON 后再拼接重算签名。
- **物理幂等去重**：将 `providerEventId`（如 Stripe `event.id`）写入唯一索引表；重复投递直接返回 `200`，绝不重复发权益或扣款。
- **单调状态机**：订阅状态更新按 `event.created` 或版本号做单调校验，防止乱序 Webhook 将“已激活”回退为“待支付”。
- **快速响应**：Webhook 处理只做验签 + 落库/投递队列后秒回 `200`，不在回调链路里同步调用慢速外部服务。

## 7. 验收

- [ ] 配额并发测试零超卖，第 N+1 次返回 429
- [ ] 跨用户读写返回 404
- [ ] 队列重试/停机无任务丢失
- [ ] 本地与对象存储切换零业务改动
- [ ] 分页边界（0、超上限、空结果）通过
- [ ] Webhook 同一 `event.id` 并发重放 2 次零重复入账
