---
name: git-release-merge
description: 生产分支合并发布 git 操作（整迭代 sprint→prod/部分需求 feature→prod/cherry-pick/打 tag/同步 dev/hotfix 合回+回流活跃 sprint），与 release-skill 检查层互补。触发：发布合并、prod 分支、打 tag、hotfix 合回、cherry-pick
freedom: low
applicable_flavors: [<FRAMEWORK>]
---

# Git Release Merge Skill

## 1. Skill 目标

本 Skill 用于规范 AI 参与**生产分支合并发布**的 git 操作（操作层）：从迭代分支组装发布分支、打 tag、同步 `dev`、hotfix 合回与回流。本 skill 是 `release-skill.md`（检查层）的 git 操作补充——`release-skill` 管「发布前 / 后检查什么」，本 skill 管「git 上怎么做」。

关联文档（分支模型单一事实源）：

- 项目 Git 分支规范（模板默认见 dev-delivery-lifecycle/references/git_workflow.md，接入项目可替换为本项目规范文档）
- `.agents/skills/core/release-skill.md` — 发布检查 / Changelog / 回滚方案（检查层）
- `.agents/skills/core/git-test-reset-skill.md` — test 提测重置（接力步骤③、hotfix 回流后重新提测）
- `.agents/skills/core/git-mr-skill.md` — MR 描述 / Review 响应

> 🚫 AI 不能替代发布负责人做最终发布决策。所有生产合并必须人工确认（见 release-skill §6 高风险规则）。

## 2. 适用场景

- 整迭代发布（`sprint/* → prod/*`）。
- 部分需求发布（`feature/* → prod/*` + cherry-pick）。
- 发布打 tag、同步 `dev`。
- 发布前差异校验 + 发布清单。
- hotfix 合回 `prod/*` + 回流活跃 `sprint/*`。
- 多迭代接力日的发布侧（步骤①上线 A、步骤② B 同步线上补丁）。

### 不适用

- 发布前 / 后检查、回滚方案 → `release-skill.md`
- test 提测 reset → `git-test-reset-skill.md`
- commit message → `git-commit-skill.md`
- 分支命名 / MR 描述 → `git-mr-skill.md`

## 3. 整迭代发布

从当前线上生产分支创建新生产线，合入整个迭代：

```bash
git checkout prod/v1.1
git pull origin prod/v1.1
git checkout -b prod/v1.2
git merge --no-ff sprint/v1.2
git push -u origin prod/v1.2
```

从 `prod/v1.2` 出包做最终回归，通过后打 tag（见 §7）。

发布后同步 `dev`（长期集成）：

```bash
git checkout dev
git pull origin dev
git merge --no-ff prod/v1.2
git push origin dev
```

## 4. 部分需求发布

从当前线上生产分支创建新生产线，只合入本次上线需求：

```bash
git checkout prod/v1.1
git pull origin prod/v1.1
git checkout -b prod/v1.2
git merge --no-ff feature/v1.2/PROJ-123-user-login
git push -u origin prod/v1.2
```

### 4.1 合入 prod/* 的 feature/* 必须干净

- 只包含该 Jira / 需求 ID 的代码。
- 不包含其他未发布需求。
- 不依赖未发布功能或未发布接口变更。
- 已完成自测和评审。

### 4.2 只摘提交时（cherry-pick）

如果只能摘提交，必须确认每个提交都能对应 Jira / 需求 ID：

```bash
git cherry-pick <commit-sha>
```

> 禁止从 `dev` 创建发布分支，禁止从 `dev` 随机摘取未确认提交。

## 5. 发布差异校验

发布前检查差异，确认范围正确：

```bash
git log --oneline prod/v1.1..prod/v1.2
```

确认：

- 只包含本次发布的 Jira / 需求 ID。
- 包含当前生产线最新 hotfix。
- 没有误带 `dev` / `test` 中其他未发布需求。
- 高风险链路（登录、支付、订单、钱包、优惠券、权限、全局 request/store、构建配置）已完成回归。

---

> **详细规范**：完整章节（实现细节 / 示例 / 边界）见 [references/git-release-merge-skill-core.md](references/git-release-merge-skill-core.md)，按需读取，不要整篇加载。
