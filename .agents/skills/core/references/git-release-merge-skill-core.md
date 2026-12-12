# git-release-merge-skill — 详细规范

> 从主文件拆出的完整细节。主文件保留红线与路由，按需读取本文件。

## 6. hotfix 合回 + 回流

### 6.1 创建 hotfix

从对应生产线创建：

```bash
git checkout prod/v1.2
git pull origin prod/v1.2
git checkout -b hotfix/v1.2/PROJ-888-pay-callback-fail
```

### 6.2 修复后合回 prod + 打补丁 tag

```bash
git checkout prod/v1.2
git pull origin prod/v1.2
git merge --no-ff hotfix/v1.2/PROJ-888-pay-callback-fail
git tag -a v1.2.1 -m "hotfix v1.2.1"
git push origin prod/v1.2 --tags
```

### 6.3 回流活跃 sprint

hotfix 必须先回流到所有活跃 `sprint/*`，再由活跃 `sprint/*` reset `test` 重新提测：

```bash
git checkout sprint/v1.3
git pull origin sprint/v1.3
git merge --no-ff prod/v1.2
git push origin sprint/v1.3
```

回流后若该迭代正在提测，按 `git-test-reset-skill.md` §8 reset `test` 重新提测。

### 6.4 hotfix 要求

- hotfix 只修线上问题，不夹带新需求。
- 分支名、提交、MR 必须带 Jira / 需求 ID。
- 必须有验证说明和回滚方案。
- 如果线上还停在 `prod/v1.1`，hotfix 必须从 `prod/v1.1` 拉，不从更高版本生产线拉。

## 7. 版本与标签

打附注标签（推荐）：

```bash
git checkout prod/v1.2
git pull origin prod/v1.2
git tag -a v1.2.0 -m "release v1.2.0"
git push origin prod/v1.2 --tags
```

标签语义：

- `v1.2.0`：正式发布标签。
- `v1.2.1`：补丁发布标签。
- `v1.2.0-beta.1` / `v1.2.0-rc.1`：预发布标签。

> `prod/*` 建议只保留主次版本（`prod/v1.2`），具体发布点用 tag 区分。

## 8. 多迭代接力发布（步骤①②）

> 接力日：上线迭代 A + 提测迭代 B。顺序红线见根规范 §6.3 / `git-test-reset-skill.md` §6。

### 8.1 步骤① 上线 A（本 skill 负责）

```bash
git checkout prod/v1.1
git pull origin prod/v1.1
git checkout -b prod/v1.2
git merge --no-ff sprint/20260814
git push -u origin prod/v1.2
git tag -a v1.2.0 -m "release v1.2.0"
git push origin prod/v1.2 --tags
```

### 8.2 步骤② 同步 B（本 skill 负责）

```bash
git checkout sprint/20260820
git pull origin sprint/20260820
git merge --no-ff prod/v1.2     # 拉入迭代 A 上线后的最新代码
git push origin sprint/20260820
```

### 8.3 步骤③ 提测 B

见 `git-test-reset-skill.md` §6（reset test 指向 sprint/20260820）。

## 9. 发布清单模板

每次发布必须维护清单：

```md
## 发布分支
- 分支：prod/v1.2
- 基线：prod/v1.1
- 标签：v1.2.0

## 本次发布需求
- PROJ-123 用户登录
  - 来源分支：feature/v1.2/PROJ-123-user-login
  - 合并请求：

## 已进 test / dev 但不发布
- PROJ-200 优惠券中心
  - 来源分支：sprint/v1.3
  - 不发布原因：下个版本发布

## 包含的线上修复
- PROJ-888 支付回调失败
  - 来源：prod/v1.1 / v1.1.1

## 验证结果
- H5：
- 微信小程序：
- Android App：
- iOS App：

## 风险与回滚
- 风险：
- 回滚方案：
```

## 10. 输出格式

AI 执行发布合并时的输出：

```md
## Release Merge

- 来源分支：sprint/v1.2
- 目标分支：prod/v1.2
- 基线：prod/v1.1
- 发布类型：整迭代 / 部分需求 / hotfix

## Merge Commands

（实际执行的 git 命令）

## Tag

- v1.2.0（附注标签）

## Diff Check

- git log --oneline prod/v1.1..prod/v1.2 结果摘要
- 确认只含本次发布 Jira / 需求 ID

## Rollback Plan

（回滚方案，见 release-skill）

## Human Approval Required

（高风险链路人工复核项）
```

## 11. 检查清单

```text
[ ] 发布分支 prod/vx.y 从当前线上 prod/* 创建（非 dev）
[ ] 整迭代用 merge --no-ff sprint/*；部分需求用 merge --no-ff feature/*
[ ] cherry-pick 的每个提交都对应 Jira / 需求 ID
[ ] 打附注标签（git tag -a）
[ ] 发布后同步 dev
[ ] 发布差异校验通过（git log prod/v1.1..prod/v1.2）
[ ] 发布清单已维护
[ ] hotfix 只修线上问题，不夹带新需求
[ ] hotfix 已回流所有活跃 sprint/*
[ ] hotfix 回流后活跃 sprint 已 reset test 重新提测
[ ] 接力场景顺序正确（上线 A → 同步 B → reset test）
[ ] 高风险链路已人工确认
```

## 12. 禁止事项

- 禁止 AI 单独决定发布（必须发布负责人确认）。
- 禁止从 `dev` 创建 `prod/*` 发布分支。
- 禁止从 `dev` cherry-pick 未确认提交发布。
- 禁止把 `test` 当作生产发布来源或发布范围依据。
- 禁止部分发布时不维护发布清单。
- 禁止为了部分发布临时删除、注释未发布需求代码。
- 禁止 hotfix 后忘记回流活跃 `sprint/*` 和 `test`。
- 禁止 hotfix 夹带新需求。
- 禁止直推 `prod/*`、`dev`（必须走 MR / 受控合并）。
- 禁止绕过发布差异校验直接发布。

