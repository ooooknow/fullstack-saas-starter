# mcp-tools-skill — 详细规范

> 从主文件拆出的完整细节。主文件保留红线与路由，按需读取本文件。

## 5. <BROWSER_MCP>（H5 浏览器自动化）

### 5.1 适用场景

- H5 页面截图、样式验证、交互流程检查、控制台错误排查。
- 实现页 vs 设计稿 / UI 清单的视觉验收（配合 `ui-verification-skill.md`）。

### 5.2 调用流程

```text
1. 启动本地 H5：pnpm dev:saas:h5
2. browser_navigate 打开本地页面
3. browser_snapshot / browser_take_screenshot 取结构或视觉
4. browser_console_messages 读控制台错误
5. 必要时 browser_click / browser_type 做交互验收
```

### 5.3 红线

- **只用于 H5**；微信小程序 / App / 鸿蒙用各自平台工具与真机。
- 只连本地或测试环境，**生产页面只读**。
- 可能读取浏览器登录态，不作团队共享能力。
- AI 不得通过 <BROWSER_MCP> 对生产环境做写操作（下单、改配置、发布）。
- 官方包 `@<BROWSER_MCP>/mcp`（前缀 `mcp__<BROWSER_MCP>__*`）为主推；executeautomation 旧版（`mcp__<BROWSER_MCP>__*`，大写 P）逐步迁移。
- 安装与配置见 `docs/guide/19-mcp-setup-and-usage.md §3`。

---

## 6. <API_DOC_MCP>（接口文档读取）

### 6.1 适用场景

- 接口接入联调时读取 <API_DOC_MCP> 文档定义，校验请求 / 响应字段、类型、枚举。
- 替代手动翻文档，核对契约（配合 `api-skill.md`）。

### 6.2 调用流程

```text
1. 按 <API_DOC_SITE> 连接团队 <API_DOC_MCP> 站点
2. 查询目标接口定义（路径、方法、参数、响应）
3. 与 src/api 实现 + src/typings 类型核对
4. 发现差异列入「待确认问题」
```

### 6.3 红线

- **只读**：读取接口定义，不修改 <API_DOC_MCP> 文档。
- 不要求 AI 通过 MCP 做写操作。
- 安装与配置见 `docs/guide/19-mcp-setup-and-usage.md §4`。

---

## 7. 通用红线

```text
1. 只读 / 只查询优先；写操作（batch_design、set_variables）按确认节奏执行。
2. 交互式鉴权 MCP（如 claude.ai 类）不进 headless / cron 流程，可能缺席。
3. 外发到 MCP 的内容视为公开：可能被缓存或索引，即使后续删除。
4. 不通过 MCP 提交密钥 / AppID / 生产地址 / 用户隐私数据。
5. 第三方 MCP 引入前必须人工 Review 工具权限与数据流向。
```

---

## 8. 与 workflow 的集成点

| workflow 阶段 | 用哪个 MCP | 说明 |
| --- | --- | --- |
| `development.md` §6 UI 设计前置 | <DESIGN_MCP> / <DESIGN_MCP> | 取稿 → design-analysis → 清单 |
| `development.md` §5 接口清单 | <API_DOC_MCP> | 契约核对 / 字段校验 |
| `development.md` §7 文档查询 | Context7 | 新库 / 不确定 API 核查 |
| `bugfix.md` 定位 | Context7 | 怀疑是库行为时核查版本差异 |
| `refactor.md` 方案 | Context7 | 升级 / 迁移路径核查 |
| `pr-review.md` | Context7 | 复核可疑 API 用法 |
| `ui-verification-skill.md` | <BROWSER_MCP> | H5 视觉验收 / 控制台错误 |

---

## 9. Review Checklist

```text
[ ] <DESIGN_FILE> 文件是否仅通过 <DESIGN_MCP> MCP 访问（未用 Read/Grep）
[ ] 写操作前是否 get_editor_state 拿到 schema
[ ] get_screenshot 是否只在区块完成后使用（非每步）
[ ] 引入新库 / 不确定 API 是否经 Context7 核查
[ ] Context7 单问题是否 ≤ 3 次，结论是否记入 plan
[ ] <BROWSER_MCP> 是否仅用于 H5 且生产只读
[ ] <API_DOC_MCP> 是否仅读取接口定义未做写操作
[ ] 是否避免向 MCP 外发密钥 / 生产数据
```

---

## 10. 禁止事项

```text
1. 禁止对 <DESIGN_FILE> 文件使用 Read / Grep。
2. 禁止未持 schema 调用 batch_design / batch_get 之外的写工具。
3. 禁止凭训练记忆断言版本敏感 API（必须 Context7 / 官方核查）。
4. 禁止把交互式鉴权 MCP 纳入无人值守流程。
5. 禁止通过 MCP 外发密钥、AppID、生产地址、用户隐私。
```

