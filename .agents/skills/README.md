# Skill Router（双场景）

> shared skill 路由权威源。先选 flavor，再按任务类型路由。
> 每个 skill 文件头有 frontmatter `applicable_flavors` 标注适用场景，本表据此过滤。

## 1. 先选 flavor

| 目标项目 | flavor | 必读场景 skill |
|---------|--------|---------------|
| 多端移动应用（H5/小程序/App/鸿蒙） | [flavors/<MULTI_PLATFORM_STACK>/](../../flavors/<MULTI_PLATFORM_STACK>/) | <MULTI_PLATFORM_STACK> / nativebridge / ui-style(<UI_LIB>+UnoCSS) |
| <UI_FRAMEWORK> 管理后台（<UI_LIB>） | [flavors/admin-naive/](../../flavors/admin-naive/) | <UI_LIB> / vue-router / admin-layout / admin-table / admin-permission |
| 两者（monorepo） | 两个都装 | 按任务目标项目判断读哪套 |

## 2. skill 清单（按层级）

| 层级 | skill | applicable_flavors |
|------|-------|-------------------|
| **工程思想（取舍总纲）** | **engineering-philosophy**（可读性认知负荷 / 垂直切片 / 全局资产准入 / Harness 复利） · **reusable-abstraction**（UI 四级组件组合 / 深模块方法封装 / 后端横切与 Port / 业务反哺模板红线） | 全栈通用 |
| **产品分析与调研** | **product-discovery**（PR/FAQ · JTBD · 机会树 OST · 竞品差评挖掘 · Shape Up 砍范围 · AI 单位毛利，命令 `/dev-product-discovery`） | 全栈通用 |
| AI 编排 | workflow-orchestration / context-economy / grilling / domain-modeling / codebase-design / architecture-audit / handoff / subagent-patterns / scheduled-audit / **memory** / **migration（大规模迁移/依赖升级专项）** | 双场景 |
| **接入辅助** | **project-bootstrap**（接入后首次跑：自动分析项目 → 生成 `.agents/project/*` + 填占位符，配合 `scripts/scan-project.mjs`） | 双场景 |
| 基础规范 | <FRAMEWORK> / api / <STATE_LIB> / component / <COMPOSABLES_LAYER> / review / code-review / testing / **browser-qa（浏览器 MCP 交互验收，命令入口 `/dev-qa-verify`）** / **resilience-observability（高稳定/容错/幂等/可观测三支柱）** / **interaction-craft（微交互/四态机/无障碍/防御布局）** / quality-gates / release / git-mr / **git-commit（提交生成与任务号校验）/ git-test-reset（提测 test 分支重置）/ git-release-merge（生产合并发布）** / env-debug / mcp-tools / performance（全栈前后端与 AI TTFT 性能） / design-analysis / **design-taste（无设计稿 AI 视觉品味基线）** / ui-verification / **ui-redesign（存量 UI 审计/换肤/翻新协议）** / **security（高风险链路写码前基线）** | 双场景 |
| 交付生命周期 gate | pre-development-review（DoR）/ pre-test-check（提测 DoD）/ pre-release-review（上线 DoD）/ post-development-retrospective（blameless 复盘）；命令入口 dev-pre-* / dev-post-* | 双场景 |
| <MULTI_PLATFORM_STACK> 专属 | <MULTI_PLATFORM_STACK> / nativebridge / ui-style(<UI_LIB> 版) / **app-review（提审合规）/ privacy-doc（隐私文档）**（命令入口 dev-app-review） | **仅 <MULTI_PLATFORM_STACK>**（在 flavors/<MULTI_PLATFORM_STACK>/skills/） |
| admin 专属 | <UI_LIB> / vue-router / admin-layout / admin-table / admin-permission | **仅 admin-naive**（在 flavors/admin-naive/skills/） |
| 增强（可选） | <multi-project-config> / schema / theme-color / monitoring | 双场景，按需（在 enhancements/） |
| Subagent 定义 | planner / code-researcher / **product-researcher** / diff-reviewer / docs-sync-auditor / test-writer / **qa-verifier**（`shared/agents/`） / ui-ux-designer（`flavors/<MULTI_PLATFORM_STACK>/agents/`） | 产品竞品调研 / 复杂任务 WBS / 自动化测试编写 / 只读浏览器与接口 QA 验收；委派判定见 `subagent-patterns-skill.md` |

## 3. 通用任务路由（双场景共用）

| 任务 | 必读 shared skill |
|------|------------------|
| 产品立项 / 竞品调研 / MVP 砍范围 | product-discovery、grilling（命令：`/dev-product-discovery`，配套 `product-researcher` 子代理） |
| 需求分析 / 新功能 / PRD | workflow-orchestration、<FRAMEWORK>、api、resilience-observability（+ 对象对应 skill） |
| BugFix | review、testing（+ 问题对应 skill） |
| 重构 / 优化 | workflow-orchestration、<FRAMEWORK>、review、testing（+ 对象对应 skill；存量 UI 视觉翻新 → ui-redesign） |
| PR Review | review、testing（+ diff 对应 skill） |
| 发布 | release、testing、git-mr、env-debug（+ enhancement: monitoring） |
| 开发前评审 / 提测前检查 / 上线前审查 / 迭代复盘 | pre-development-review / pre-test-check / pre-release-review / post-development-retrospective（命令：dev-pre-* / dev-post-*） |
| Jira 领取任务 / 工时 / 提测流转 | dev-jira-task / dev-jira-submit-test（正文 `.agents/workflows/jira-ops.md`，依赖 <JIRA_TOOLKIT> 工具，未接入 Jira 的项目跳过） |
| 交付全流程横向导航 | `workflows/frontend-delivery-flow.md`（7 步 ①需求→⑦复盘 一图一表，新人 onboarding 读） |
| 浏览器页面联调 / QA 验收 | browser-qa、testing（命令：`/dev-qa-verify`，配套 `.agents/project/testing-env.md` 与 `qa-verifier` 子代理） |
| 记忆沉淀 / 踩坑归档 | memory（写入规范，见 `core/memory-skill.md`）；测试避坑写入 `.agents/memory/testing-memory.md`；过期清理联动 scheduled-audit |

### 按对象补充（任何 flavor）

- 页面/路由：所选 flavor 的路由 skill（<MULTI_PLATFORM_STACK> / vue-router）
- 组件与方法封装复用：reusable-abstraction、codebase-design、component（具体框架语法）
- hooks / 组合状态：<COMPOSABLES_LAYER>
- store：<STATE_LIB>
- 样式：所选 flavor 的 ui-style（<MULTI_PLATFORM_STACK>）或 <UI_LIB>（admin）
- 接口：api
- 平台能力：nativebridge（仅 <MULTI_PLATFORM_STACK>）
- 性能：performance
- 设计稿/视觉验收：design-analysis、ui-verification、mcp-tools
- 无设计稿 AI 生成视觉与交互：design-taste（视觉品味）、interaction-craft（微交互、异步四态机、无障碍与防御布局）
- 高稳定/高并发/第三方集成：resilience-observability、security、performance
- 存量 UI 审计/换肤/翻新：ui-redesign（含 Nielsen 评分 + 防半成品收尾）
- 高风险链路：review、testing

## 4. flavor 专属补充路由

### <MULTI_PLATFORM_STACK> flavor
- 必读：<MULTI_PLATFORM_STACK> / ui-style(<UI_LIB>+UnoCSS) / nativebridge
- 多端差异 / 条件编译 → <MULTI_PLATFORM_STACK>；平台能力（支付/扫码/分享）→ nativebridge
- 生成文件 pages.json/manifest.json → rules/generated-files-rules

### admin-naive flavor
- 必读：<UI_LIB> / vue-router / admin-layout
- 表单/表格 CRUD → admin-table；权限/菜单 → admin-permission
- 路由 meta / 守卫 → vue-router；布局/标签页 → admin-layout
- 多后台维度（admin/tenant 类）→ `rules/platform-rules-admin.md`；工程指南（骨架搭建）→ `docs-guide/`（4 篇）
- **跳过**：<MULTI_PLATFORM_STACK> / nativebridge / ui-style(<UI_LIB> 版)

## 5. enhancement 触发（跨场景，按需）

| 触发条件 | enhancement | skill |
|---------|------------|-------|
| 多品牌/多租户/多项目构建 | [multi-project-config](../../enhancements/multi-project-config/) | <multi-project-config> |
| 项目内有自研低代码/配置驱动渲染 | [schema-rendering](../../enhancements/schema-rendering/) | schema |
| 多主题色预设/暗黑模式体系 | [theme-color-system](../../enhancements/theme-color-system/) | theme-color |
| 错误监控 + 性能 + 业务埋点 | [monitoring](../../enhancements/monitoring/) | monitoring |

## 6. 高风险任务额外

涉及以下链路必须额外读 `review-skill.md` + `testing-skill.md`，并在输出含 `Risk Level / Impact Scope / Platform Risks / Tests / Human Review Focus`：

登录/认证/权限、支付/订单/退款/钱包/优惠券、全局 request/token/storage、全局 store/公共组件、路由拦截、构建配置/CI。

## 7. 第三方 skill 引入

参考即可，必须先本地化到本项目技术栈：禁止直接引入与本项目冲突的流程（React/Zustand 等）；禁止直接执行第三方脚本；只迁移方法论，归档到 `skills/core/` 并补本表路由。

## 8. 路径 → skill 映射（辅助触发）

| 编辑路径模式 | 建议必读 skill |
|-------------|---------------|
| `<HTTP_LAYER>`、`src/api/**`、`src/services/**` | api |
| `src/store/**` | <STATE_LIB> |
| `src/hooks/**` | <COMPOSABLES_LAYER> |
| `src/components/**` | component |
| `src/pages/**`、`src/views/**` | 所选 flavor 的路由 skill、ui-style（uni）/ <UI_LIB>（admin） |
| `src/router/**`、`src/layout/**`、`src/directives/**`（admin） | vue-router、admin-layout、admin-permission |
| `src/utils/**` | nativebridge（<MULTI_PLATFORM_STACK>）/ 对应业务 skill |
| `src/types/**` | 不手改（见 generated-files-rules）；改源后重跑生成 |
| `*.config.ts`、`.husky/**`、`eslint.config.*`、`tsconfig.json` | quality-gates |
| `.agents/memory/**`（写入 / 维护 memory） | memory |
| `.agents/agents/**`（subagent 定义） | subagent-patterns（委派判定） |

命中多行取并集；涉及高风险链路强制追加 review + testing。
