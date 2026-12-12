# Validation Checklist（Stop 阶段必检项）

> Stop Hook（`scripts/ai-hooks/stop-validate.mjs`）在 AI 准备结束任务时执行的检查清单。
> 引用 `.agents/rules/high-risk-rules.md` 的输出要求，不重复定义字段。

## 分级校验策略（权威源，2026-10-27 起）

校验按「何时全量、何时增量」分级，避免每次改码都跑全量 lint/type-check/test 导致多任务并行卡顿：

- **L0 执行中（改码循环内）— 零 CLI 校验**：不跑 lint / type-check / test / 构建；依赖 IDE 诊断 + post-edit-check 静态规则 + AI 自查。构建验证仅限用户明确要求或改动涉及构建链路。
- **L1 任务收尾（默认档，本次有代码改动）— 只跑增量**：`pnpm exec eslint <改动文件>`（秒级）+ 项目可用的增量测试（如 `test:related`）；类型增量可选（类型/逻辑复杂时）；页面 / 交互 / 样式 / 路由 / 请求对接类改动**必做运行时验证**（见 `.agents/rules/runtime-verify-rules.md`）；**不跑全量**；多命令串行不并行（防卡顿）。
- **L2a 提交档（触发词：提交 / commit）— 增量，分钟内**：类型增量检查必跑（`pnpm type-check` 或项目的增量类型命令）；lint / spec 若已由 pre-commit 的 lint-staged 自动兜底，AI 不必主动重复，报告注明「L2a，lint/spec 走 hook」。
- **R 审查档（触发词：审查 / 检查 / 自审 / code review / review / PR 阅读）— 审本次改动，不是重跑全仓**：
  - 先取范围（项目的 `review:scope` 或 git diff + 域分布 + 高风险面 + 契约层）。
  - 三圈阅读：① 本次 diff 逐行 → ② 一跳关联（被改模块引用方 + 对应 spec 是否仍成立）→ ③ 全仓仅在命中高风险 / 契约层时扩到引用面。
  - 校验只用增量（`check:changed` + `test:changed`，契约层/复杂逻辑再加 `type-check:changed`）；**不跑全量 lint / test**——CI 已按路径分流承担全量。
  - 两次连续任务的同一预存失败可引用上轮结果（注明出处）。
- **L2b 全量档（触发词：提测 / 上线 / release / 合并前最终判定；流程节点 dev-pre-test-check / dev-release / dev-jira-submit-test）**：全量 `pnpm lint` + 全量 `pnpm test`（未配置测试框架的项目以 lint + type-check + 自测 Checklist 替代）+ 类型增量；构建按对应 workflow；两次连续任务的同一预存失败可引用上轮结果（注明出处）。

**不可降级例外**：命中类型契约层（`src/typings/` / `src/api/` / `src/types/` / 请求层目录）时，即使 L1 也必须跑全量 `pnpm type-check` 并修复全部使用方。

**dev server 进程纪律**（运行时验证联动）：启动前先查端口，已有实例直接复用、不重复启动（重复进程树可达数 GB）；需要启动时用后台任务方式、日志落文件；不是自己拉起的实例用完不要关，确需停止时只停自己那一个。详见 `.agents/rules/runtime-verify-rules.md`。

**记忆召回**：任务开始时按 `.agents/rules/memory-recall-rules.md` 显式 Grep 检索记忆；**不要整读 `MEMORY.md`**，也没有任何工具会自动注入团队记忆。

## 标准输出五项（必检）

AI 结束任务前，输出必须包含以下五项。`stop-validate.mjs` 扫描输出，缺失则提示补充（第一阶段 warning，不阻断）。

- [ ] **Summary** — 改动摘要
- [ ] **Changed Files** — 变更文件清单
- [ ] **Platform Risks** — 平台风险（多端项目列受影响平台；Web 单端项目写「无跨端影响」或浏览器兼容性风险）
- [ ] **Tests / Validation** — 测试与验证情况（按上方「分级校验策略」执行并**注明档位** L0/L1/L2a/R/L2b；L1 写明增量命令与结果，页面/交互类写明 dev 实例 + 浏览器验证了哪些页面、结果如何，没做要写原因；R/L2b 写明审查/全量命令与结果；契约层例外须注明全量 type-check 结果）
- [ ] **Human Review Focus** — 人工复核重点

> 若缺失：AI 不应直接结束，应继续补充。

## 六阶段产物检查（对照 development.md §4）

复杂任务按六阶段推进时，Stop 阶段额外核对各阶段产物是否可追溯。小任务合并阶段须说明，不强制每阶段独立输出。

- [ ] **研究**：输入分型 + 需求完整度评分 + 待确认问题（或说明该任务为何可跳过评分）
- [ ] **构思**：推荐方案 + 取舍理由；存在分歧时 ≥ 2 方案
- [ ] **计划**：拟改文件清单（新增 / 修改 / 不手改生成文件）+ 验证方式
- [ ] **执行**：改动符合计划范围；计划外扩范围已回 §4.3 更新清单
- [ ] **优化**：本次改动自检（重复逻辑 / 无意义 any / loading-empty-error / 平台风险标注）
- [ ] **评审**：上方标准输出五项齐全 + plan 状态 / 归档已处理（若有 plan）

> 与「分级确认门禁」关系：本检查只覆盖「产物可追溯」；「AI 是否在 `⛔ 必停` 点及时请求确认」不在 hooks 检测范围，靠 AI 自律与用户介入（见 `development.md` §4 末尾「确认强制力来源」）。

## code-review 自审检查（必检）

涉及代码修改 / 新增时，Stop 阶段额外核对：

- [ ] 是否已用 `dev-code-review`（→ `core/code-review-skill.md`）对本次变更自审
- [ ] `[CRITICAL]` / `[MAJOR]` 问题是否已处理，或已纳入 Human Review Focus
- [ ] Human Review Focus 是否包含审查结论（纯文档 / 注释 / 配置文案修改可豁免）

## SDD 闭环检查

若本次改动命中高风险文件或属大中型需求，额外检查：

- [ ] 是否已判断 SDD 适用性（是否需要 proposal / tasks / spec delta）
- [ ] 是否存在 change-id（`.agents/sdd/changes/*`）
- [ ] tasks 是否完成、是否需要 archive

> Hook 只提示缺失，不自动创建或归档 SDD change。

## 高风险链路额外检查

命中 `.agents/hooks/high-risk-files.md` 清单时，额外要求：

- [ ] **Impact Scope** — 影响范围
- [ ] 哪些端必须验证（明确列出）
- [ ] 哪些链路必须人工复核
- [ ] 是否涉及生成文件源头（若是，提示改源头而非手改生成文件）

## PostToolUse 检查项（编辑后）

`post-edit-check.mjs` 在文件编辑后扫描（git diff 变更文件）：

- [ ] 页面是否直连原生请求 API（须走 `<HTTP_LIB>` + `src/api`）
- [ ] `window` / `document` / `浏览器本地存储` 是否平台分支隔离
- [ ] 是否出现无意义 `any` / `as any`
- [ ] 新页面是否登记 `<路由配置源>`（新增 `src/pages/**` 或 `src/<MODULES>/**/pages/**` 时）
- [ ] 生成文件是否被手改（完整清单见 `.agents/rules/generated-files-rules.md`）
- [ ] 高风险文件改动是否标记 High Risk
- [ ] 是否存在疑似纯重命名字段映射（`{ name: data.userName }`）；语义转换须加注释，红线见 `.agents/rules/project-rules.md`
- [ ] 改动 `src/typings/` / `src/api/` / `src/types/` 是否已跑 `pnpm type-check` 并修复全部使用方

## Definition of Done

一个 AI 任务完成，至少：

- [ ] 输出五项齐全
- [ ] 高风险链路（若有）已标记 High Risk + 人工复核重点
- [ ] 平台影响已评估
- [ ] 测试与回归说明充分（不以「没发现问题」为由省略）
- [ ] 接口字段变更（若涉及）已跑 `pnpm type-check` 并修复全部使用方，字段全链路同名
- [ ] 若引入新目录 / 新约定 / 新依赖 / 新全局模式，已同步更新 rules / AGENTS.md / CLAUDE.md
- [ ] 涉及代码变更时已使用 code-review 技能自审，审查结论纳入 Human Review Focus
- [ ] SDD 闭环（若适用）已说明
