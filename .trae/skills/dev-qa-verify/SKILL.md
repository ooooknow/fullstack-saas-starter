---
name: dev-qa-verify
description: "本地开发与提测前浏览器 MCP + 接口联调验收入口。路由到 core/browser-qa-skill.md 与 core/testing-skill.md：自动核验页面交互、Console 零报错、Network 状态码与 PC/H5 双视口。触发词：浏览器验收、页面自测、联调验收、QA验收、MCP测页面。"
---

# QA Verify（命令入口 · 引用 `core/browser-qa-skill.md`）

## 执行流程

1. 必读真源：`.agents/skills/core/browser-qa-skill.md` 与 `.agents/skills/core/testing-skill.md`。
2. 读取本项目 `.agents/project/testing-env.md` 与 `.agents/memory/testing-memory.md`，确认端口、造数命令与本地测试角色。
3. 可委派 `qa-verifier` 子代理按 6 步 SOP 执行：服务存活检查 → 页面交互 → Console 门禁 → Network 门禁 → PC (`1440x900`) / H5 (`390x844`) 双视口核验 → 输出结构化 QA 验收单（Pass / Conditional Pass / Blocked）。
4. 若发现可复用回归坑位，按 `memory-skill.md` 规范沉淀至 `.agents/memory/testing-memory.md`（严禁写入任何真实密码或密钥）。
