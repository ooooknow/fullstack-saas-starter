---
name: git-commit
description: 生成/审查/修复 commit message，对齐 husky（任务号前置 + Conventional Commits + scope + header ≤120）。触发：提交、commit message、husky 拦截、commitlint、任务号、--amend
freedom: low
applicable_flavors: [<FRAMEWORK>]
---

# Git Commit Skill

## 1. Skill 目标

本 Skill 用于规范 AI 生成、审查和修复 Git commit message，确保提交信息符合项目的 **Jira 任务号 + Conventional Commits** 格式，通过 husky `commit-msg` 拦截。

关联文档：

- `USAGE_GUIDE.md` — Jira CLI 工具使用规范（任务号要求来源）
- `.agents/rules/git-commit-rules.md` — 提交格式规则（红线）
- `.agents/skills/core/git-mr-skill.md` — 分支 / MR / Review 响应
- `.agents/skills/core/quality-gates-skill.md` — 门禁与 CI

## 2. 适用场景

- 生成 commit message。
- 审查用户已有的 commit message 是否合规。
- husky 拦截后的修复引导。
- 提交拆分建议。
- 多任务号场景处理。

### 不适用

- 分支命名 / MR 描述 / Review 响应 → `git-mr-skill.md`
- 发布检查与回滚 → `release-skill.md`
- 门禁与 CI 配置 → `quality-gates-skill.md`

## 3. 核心格式

```text
<任务号> <type>(<scope>): <subject>
```

| 字段 | 必填 | 说明 | 示例 |
| --- | --- | --- | --- |
| 任务号 | ❌ 推荐 | Jira 任务号，大写，`<KEY>-<数字>`。不带也能提交（warning 提醒） | `TASK-4853` |
| type | ✅ | conventional commit 类型，单一、小写 | `feat` / `fix` / `refactor` |
| scope | ❌ | 模块名（软指引） | `(mall)` / `(schema)` |
| subject | ✅ | 简明描述，祈使句，无结尾句号 | `实现商品详情页` |

两种格式均支持：

```text
TASK-4853 feat(mall): 新增骨架屏    ← 推荐（带任务号，Jira 自动归档）
feat(mall): 新增骨架屏              ← 允许（不带任务号，warning 提醒）
```

多任务号用逗号分隔：`TASK-4853,TASK-4854 refactor: 统一重构`

完整 type 白名单和 scope 推荐见 `.agents/rules/git-commit-rules.md`。

## 4. 生成流程

### 4.1 收集任务号

生成 commit message 时，**推荐**带上 Jira 任务号（用于 Jira 自动归档和工时统计），但不强制：

1. **从用户上下文获取**：用户在对话中提到的任务号（如"帮我提交 TASK-4853 的改动"）。
2. **从分支名推断**：分支命名 `<type>/<summary>-<issue>`（如 `feat/goods-detail-TASK-4853` → `TASK-4853`）。
3. **主动询问**：如果改动明确对应某个 Jira 任务但无法从上下文推断任务号，可主动询问。如果确实不对应 Jira 任务（如纯重构、chore），可不带任务号。

> 任务号是推荐而非强制。不带任务号也能提交（commitlint 给 warning 但不阻断）。带任务号可被 Jira CLI 工具自动归档。

### 4.2 判定 type

按主要变更选 type（多类变更取权重最高）：

| 信号 | type |
| --- | --- |
| 新增文件 / 新页面 / 新接口 / 新功能 | `feat` |
| 修复用户可感知的 bug | `fix` |
| 结构 / 命名 / 抽象调整（非新增非修 bug） | `refactor` |
| 包体 / 启动 / 渲染性能优化 | `perf` |
| 格式 / 命名修正（不改逻辑） | `style` |
| 文档 / rules / guide | `docs` |
| vite-plugins / scripts / vite.config / 依赖 | `build` |
| 版本 bump / 配置微调 | `chore` |
| CI 配置 | `ci` |
| 回滚某次提交 | `revert` |
| 测试 | `test` |

> 禁止复合 type（如 `refactor & fix`）→ commitlint `type-enum` 拒绝。

### 4.3 判定 scope

从改动文件路径推断 scope：

| 路径 | scope |
| --- | --- |
| `src/<SUBPACKAGE_DIR>/Mall/**` | `Mall` |
| `src/<SUBPACKAGE_DIR>/<LIVE_MODULE>/**` | `<LIVE_MODULE>` |
| `src/<SUBPACKAGE_DIR>/Message/**` | `Message` |
| `src/http/**`、`src/api/**` | `http` / `api` |
| `src/store/**` | `store` |
| `src/hooks/**` | `hooks` |
| `src/components/**` | `components` |
| `src/schema/**` | `schema` |
| `config/projects/**` | `config` |
| `docs/guide/**` | `guide` |
| `scripts/**`、`vite.config.ts` | `build` |

跨模块改动用逗号：`TASK-4853 feat(<PROJECT_A>, schema, config): xxx`

### 4.4 生成 subject

- 祈使句（中文直接描述动作即可，如"实现商品详情页"而非"实现了商品详情页"）。
- 不加结尾句号。
- 简明扼要，细节下沉到 body。
- 含任务号前缀后 header 总长 ≤ 120 字符。

### 4.5 生成 body（可选但推荐）

```text
TASK-4853 feat(mall): 新增商品详情页骨架屏

- 商品详情页加载期间展示骨架屏，降低白屏感知
- 复用 Skeleton 组件，按楼层粒度配置占位
- 移除旧的 loading spinner 方案
```

## 5. 审查流程

审查用户已有的 commit message 时，按以下顺序检查：

1. **任务号**：开头是否有大写 Jira 任务号？→ 无则建议 `git commit --amend` 补充。
2. **type**：是否单一、小写、在白名单内？→ 不合规则建议修改。
3. **subject**：是否非空、无结尾句号、祈使句？→ 不合规则建议修改。
4. **header 长度**：含任务号是否 ≤ 120 字符？→ 超长则建议精简或拆 body。
5. **scope**：是否对齐模块名？（软指引，不强制）

---

> **详细规范**：完整章节（实现细节 / 示例 / 边界）见 [references/git-commit-skill-core.md](references/git-commit-skill-core.md)，按需读取，不要整篇加载。
