# Core Skill 分层规范（目标结构）

> 生产项目把 `core/` 从扁平文件重排为 11 个职责子目录后，召回路径更清晰、冲突更少。
> 本文件记录目标分组；**当前母仓保留扁平文件名以兼容 adapter / SKILL_MAP 引用**，后续按批次迁移，迁移时同步更新引用。

## 目标分组

| 目录 | 职责 | 典型 skill |
| :--- | :--- | :--- |
| `basics/` | 语言/框架基础写法 | `react-typescript-skill`、`<FRAMEWORK_SKILL>`、`api-skill` |
| `view/` | 视觉与设计 | `design-taste-skill`、`design-analysis-skill`、`ui-redesign-skill`、`ui-verification-skill` |
| `data/` | 数据建模与存储 | `domain-modeling-skill`、`migration-skill`、`component-skill` |
| `schema/` | 契约与类型 | `api-skill`（契约段）、`contract-sync-skill`、`context-economy-skill` |
| `quality/` | 质量与测试 | `testing-skill`、`code-review-skill`、`test-impact-skill`、`security-skill` |
| `delivery-gate/` | 交付门禁 | `pre-development-review-skill`、`pre-test-check-skill`、`pre-release-review-skill`、`post-development-retrospective-skill` |
| `git-release/` | 提交与发布 | `git-commit-skill`、`git-mr-skill`、`git-release-merge-skill`、`release-skill` |
| `governance/` | 治理与记忆 | `memory-skill`、`scheduled-audit-skill`、`subagent-patterns-skill` |
| `platform/` | 跨平台约束 | `platform-rules`、`high-risk-rules` 对应的 skill |
| `compliance/` | 合规与隐私 | `privacy-doc-skill`、`app-review-skill` |
| `release-center/` | 打包与上架 | 证书 / 发布流水线 / 项目管理类 skill |

## 迁移纪律

1. **一次只挪一组**，挪完立刻跑 `npm run check`（adapter 一致性 + frontmatter 校验）。
2. 同步更新 `skills/README.md` 路由表、`sync-adapters.mjs` 的 `SKILL_MAP`、各 adapter 的「必读 skills」。
3. 子目录内仍遵循 frontmatter 三件套 + 80–200 行收敛（薄入口豁免行数）。
4. 迁移只改路径，不改正文语义；如需改语义，单独 PR。

## 当前状态

- 母仓：`shared/skills/core/*.md` 扁平（36 个），本文件为目标蓝图。
- 生产项目：已按 11 子目录落地，可作为迁移参考。
