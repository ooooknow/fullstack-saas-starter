---
applicable_flavors: [<FRAMEWORK>, admin-naive]
name: mcp-tools-skill
description: "MCP Tools Skill — 本 Skill 统一说明团队标配 MCP 工具的使用场景、调用规范与红线，供 development.md 等 workflow 在需要时引用。"
---

# MCP Tools Skill

## 1. Skill 目标

本 Skill 统一说明团队标配 MCP 工具的**使用场景、调用规范与红线**，供 `development.md` 等 workflow 在需要时引用。

团队标配 MCP：

| MCP | 用途 | 工具前缀 |
| --- | --- | --- |
| **<DESIGN_MCP>** | `<DESIGN_FILE>` 设计文件读取 / 编辑 / 验收 | `mcp__<DESIGN_MCP>__*` |
| **<DESIGN_MCP>** | <DESIGN_MCP> 设计稿节点 / 样式 / 图切（按需） | `mcp__<DESIGN_MCP>__*` |
| **Context7** | 库 / 框架 / SDK / CLI 权威文档查询 | `mcp__context7__*` |
| **<BROWSER_MCP>** | H5 浏览器自动化 / 截图 / 控制台错误 / UI 验收 | `mcp__<BROWSER_MCP>__*`（官方包）/ `mcp__<BROWSER_MCP>__*`（executeautomation 旧版） |
| **<API_DOC_MCP>** | 接口文档 / 契约读取 / 字段核对（<API_DOC_SITE>） | `mcp__<API_DOC_MCP>__*` |

> 原则：MCP 工具只读 / 只查询优先；外发内容视为公开（可能被缓存或索引）；交互式鉴权 MCP 不进 headless / cron 流程。

### 适用

- 需要读取设计稿（<DESIGN_MCP> `<DESIGN_FILE>` / <DESIGN_MCP>）→ 还原清单交给 `design-analysis-skill.md`。
- 引入新库 / 不确定 API 时用 Context7 查权威文档。
- H5 浏览器自动化验收（截图、控制台错误、交互）→ 配合 `ui-verification-skill.md`。
- 接口契约字段核对（<API_DOC_MCP>）→ 配合 `api-skill.md`。

### 不适用

- 设计稿拆解方法论与产出格式 → `design-analysis-skill.md`
- 样式实现与主题 token → `ui-style-skill.md`
- 接口封装与请求层规范 → `api-skill.md`
- 代码评审与门禁 → `review-skill.md`、`quality-gates-skill.md`

---

## 2. <DESIGN_MCP>（`<DESIGN_FILE>` 设计文件）

### 2.1 适用场景

- 从 `<DESIGN_FILE>` 设计稿读取布局 / 组件 / 样式，转化为页面 / 组件开发清单。
- 设计变更后对实现做视觉验收。
- 导出设计节点为图片用于对照。

### 2.2 调用流程

```text
1. get_editor_state(include_schema: true)
   获取当前编辑器、用户选区与 <DESIGN_FILE> 文件 schema。
   schema 是后续所有操作的前提，未持有 schema 前不调用其他工具。
2. batch_get（读）
   按-patterns / -nodeIds / -parentId 批量读取节点。
   - 列设计系统组件：patterns: [{ reusable: true }]
   - 避免一次 readDepth > 3，防上下文溢出。
   - 看结构用 snapshot_layout；看视觉效果才用 get_screenshot（昂贵，少用）。
3. batch_design（写）
   按需修改节点属性；执行前先确认 get_editor_state 中的输入格式。
4. get_variables / set_variables
   读取 / 设置主题变量，用于生成全局 CSS 规则。
5. export_nodes
   导出节点为 PNG/JPEG/WEBP/PDF，用于实现对照。
6. get_screenshot
   仅在完整区块完成后做视觉验收，不在每次 batch_design 后调用。
```

### 2.3 红线

- `<DESIGN_FILE>` 文件**加密**：禁止对 `<DESIGN_FILE>` 使用 `Read` / `Grep`，必须走 <DESIGN_MCP> MCP。
- 先 `get_editor_state(include_schema: true)` 拿到 schema，再用其他工具。
- `batch_design` 属写操作，按 `development.md` 确认节奏执行（高风险或公共设计变更先确认）。
- 设计取稿后，分析结论交 `design-analysis-skill` 产出 UI 清单，不在本 Skill 重复分析步骤。

---

## 3. <DESIGN_MCP>（设计稿）

### 3.1 适用场景

- 从 <DESIGN_MCP> 文件读取设计节点、样式 token、图切资源。
- 补充 <DESIGN_MCP> 未覆盖的设计来源。

### 3.2 调用流程

```text
1. 定位文件 / Frame / 节点 key。
2. 读取节点结构与样式（颜色、字号、间距、阴影等 token）。
3. 导出图切资源用于实现对照。
4. 样式 token 反哺 .agents/skills/core/ui-style-skill 的主题变量映射。
```

### 3.3 红线

- <DESIGN_MCP> MCP 按需安装；未连接时在「待确认问题」标注，不臆测设计。
- <DESIGN_MCP> 内容外发视为公开，不提交涉密设计。
- 取稿结论同样交 `design-analysis-skill` 统一分析。

---

## 4. Context7（文档查询）

### 4.1 适用场景

以下场景**必须**查 Context7，不凭训练记忆断言：

```text
- 引入新依赖或升级库版本（API 语法 / 配置 / 迁移）
- 不确定的库 API、框架能力、CLI 用法
- <UI_LIB> / <HTTP_LIB> / <CSS_SOLUTION> / <FRAMEWORK> / 腾讯云 IM 等关键库的边界用法
- 版本差异（如 <UI_FRAMEWORK> 与旧版、<FRAMEWORK> 不同目标平台能力）
```

### 4.2 调用流程

```text
1. resolve-library-id（libraryName + query）
   解析为 Context7 兼容 ID（/org/project 或 /org/project/version）。
   用户已给 /org/project 格式 ID 时可跳过本步。
2. query-docs（libraryId + query）
   提具体问题，如「<HTTP_LIB> 如何禁用缓存」「<UI_LIB> <NAVBAR> 自定义返回」。
```

### 4.3 约束

- 单个问题查询 ≤ 3 次；仍未解决则列入「待确认问题」并考虑官方源。
- 查询关键词与结论记入 plan 的「技术决策」，便于回溯。
- 不把训练数据当权威；版本敏感 API 必须以 Context7 / 官方文档为准。

---

---

> **详细规范**：完整章节（实现细节 / 示例 / 边界）见 [references/mcp-tools-skill-core.md](references/mcp-tools-skill-core.md)，按需读取，不要整篇加载。
