# git-test-reset-skill — 详细规范

> 从主文件拆出的完整细节。主文件保留红线与路由，按需读取本文件。

## 7. bug 修复后重新提测

测试阶段 bug 修复后，代码先进迭代分支，再 reset test 重新提测：

```text
fix/v1.2/PROJ-125-xxx → sprint/v1.2（合回迭代）
sprint/v1.2 → test（reset --hard，重新提测）
```

```bash
# 1. fix 合回 sprint（由 git-mr / MR 流程完成，不在本 skill 范围）
# 2. sprint 最新后，reset test
git checkout test
git fetch origin
git reset --hard origin/sprint/v1.2
git push --force-with-lease origin test
```

禁止直接在 `test` 上修 bug。

## 8. hotfix 回流后重新提测

线上 hotfix 合回 `prod/*` 后，必须先回流到所有活跃 `sprint/*`，再由活跃 `sprint/*` reset `test` 重新提测：

```text
hotfix/* → prod/v1.2（hotfix 合回生产）
prod/v1.2 → 活跃 sprint/*（回流）
活跃 sprint/* → test（reset 重新提测）
```

```bash
# 假设迭代 v1.3 正在提测，需把 hotfix 同步进来
git checkout sprint/v1.3
git pull origin sprint/v1.3
git merge --no-ff prod/v1.2          # 回流 hotfix
git push origin sprint/v1.3

# 回流后 reset test
git checkout test
git fetch origin
git reset --hard origin/sprint/v1.3
git push --force-with-lease origin test
```

> hotfix 合回 prod + 打补丁 tag 的命令见 `git-release-merge-skill.md` §6。

## 9. AI 对比基准约定

- AI 基于 `test` 与迭代分支 / 上次提测点做 diff，定位问题、生成 bug 对比报告。
- 提测时请在提测说明中标注 `test` 当前的 commit 或对应 `sprint/xxxx`。
- 常用对比命令：

```bash
git log --oneline test..sprint/v1.2   # 当前提测相对上次的增量
git diff --stat <基线> test            # 文件级差异
git bisect start                       # 二分定位 first bad commit
git bisect bad test
git bisect good v1.1.0
```

## 10. 输出格式

AI 执行提测操作时的输出：

```md
## 提测操作

- 来源迭代分支：sprint/v1.2
- 目标：test（reset --hard）
- test 原 commit：<旧 commit>
- test 新 commit：<新 commit>

## Validation

- [ ] 迭代分支名正确
- [ ] reset 前已查看 test 原指向
- [ ] 使用 --force-with-lease
- [ ] 推送后校验 origin/test 指向
- [ ] 提测说明已标注 test commit / sprint
```

## 11. 检查清单

```text
[ ] 来源分支是 sprint/*（整迭代）或 feature/*（单需求，仅特殊验证）
[ ] reset 目标是 origin/<来源分支>（远端最新）
[ ] 使用 --force-with-lease，禁用 --force
[ ] reset 前确认当前提测迭代，不搞错迭代
[ ] 旧 test 若需留存已打 tag
[ ] 接力场景顺序正确（上线 A → 同步 B → reset test）
[ ] bug 修复后已先合回 sprint 再 reset test
[ ] hotfix 回流后已先同步活跃 sprint 再 reset test
[ ] 提测说明标注 test commit / sprint 分支名
```

## 12. 禁止事项

- 禁止直接往 `test` 提交代码（`git commit` 到 test）。
- 禁止用 `git merge` 代替 `git reset --hard` 提测。
- 禁止使用 `git push --force`（无 `-with-lease`）。
- 禁止从 `test` 创建任何分支。
- 禁止把 `test` 当作生产发布来源或发布范围依据。
- 禁止项目首次初始化后再次 `git checkout -b test`。
- 禁止多迭代接力时颠倒顺序（必须先上线 A → 同步 B → reset test）。
- 禁止 bug / hotfix 修复后不经过 sprint 直接动 test。

