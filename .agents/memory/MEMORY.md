# Memory 索引

> 按主题聚类分组（组内最近变更优先）。已完成的历史状态标注 `[已完成 YYYY-MM-DD]`。新条目加在对应组顶部，按需跑 `pnpm ai:setup-adapters -- --sync-memory` 镜像到 Claude 私有路径。机制见 `README.md`，写入规范见 `.agents/skills/memory-governance/SKILL.md`。

<!-- 本文件是模板空索引。接入项目后，按下方分组沉淀 memory：
     每条格式「- [标题](<slug>.md) — 一句话 hook（踩坑根因 / 关键决策 / 架构状态）」。
     memory 只记「git log / CLAUDE.md / 代码本身看不出，且未来会再用到」的 why。详见 memory-skill.md §2。 -->

## AI 治理与流程

<!-- 示例（删掉本注释后使用）：
- [禁止主动 dev 调试](no-dev-debug-manually.md) — 用户要求不主动启动 dev server / 不跑真机验收，运行时验收全交人工；AI 只做静态验证
- [外部 skill 治理立场](external-skills-governance.md) — 外部 skill 不留原始形态，本地化到 core（抽方法论→单文件+补路由+删原目录）
-->

## 业务 / 技术域

- [生产安全与防爆破避坑](../../.agents/skills/stability-security/SKILL.md) — `@fastify/rate-limit` 自定义 `errorResponseBuilder` 必须显式返回 `statusCode: 429` 并在全局 `setErrorHandler` 放行 `429 / RATE_LIMITED`，否则会被兜底吞成 500；生产默认关闭 `/docs`，并已启用 `i18n`/`theme` 严格阻断与 `seo`/`ai-safety` 可选增强
- [颜色主题与语义化 Token 门禁](../../.agents/skills/theme-governance/SKILL.md) — 已启用可选 `theme` 增强；所有 UI 只消费 `tokens.css` 语义化颜色类（`bg-canvas`/`bg-surface`/`text-ink`/`border-line`/`bg-brand`），防 FOUC 的 `getThemeInitScript` 须独立在无 `"use client"` 的 `theme-script.ts` 中避免 Next.js 16 RSC 服务端调用报错
- [多语言零硬编码门禁](../../.agents/skills/i18n-governance/SKILL.md) — 已启用可选 `i18n` 增强；所有 Web/Admin 可见文案须走 `@starter/i18n`，`packages/ui` 严禁写死单一语言默认值，并由 `post-edit-check.mjs` 静态扫描兜底
- [测试与回归避坑记忆](testing-memory.md) — 全栈四层测试高危必测点（并发 401 刷新、SSE 分片、IDOR 越权、幂等重放）与浏览器 E2E 避坑规范（严禁存放密钥）

<!-- 按项目实际技术栈继续补充分组。示例主题：认证 · 请求层 · 状态管理 · UI 组件 · 构建 · 平台能力 · 第三方库踩坑 -->
