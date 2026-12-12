# git-commit-skill — 详细规范

> 从主文件拆出的完整细节。主文件保留红线与路由，按需读取本文件。

## 6. husky 拦截与警告处理

当 `git commit` 被 commitlint 拒绝（error）或警告（warning）时：

### 6.1 诊断错误

commitlint 错误信息会指明违规规则：

| 错误规则 | 含义 | 修复 |
| --- | --- | --- |
| `jira-ticket` | 缺少任务号 | 补充任务号（warning 不阻断；推荐补充以支持 Jira 归档，可不改） |
| `type-enum` | type 不在白名单 | 改为合法 type |
| `type-empty` | 无法解析 type | 检查格式是否正确（任务号后空格 + type + 冒号） |
| `subject-empty` | 缺少描述 | 补充 subject |
| `header-max-length` | 超过 120 字符 | 精简 subject，细节下沉 body |

### 6.2 修复操作

```bash
# 修改最近一次提交信息（代码不变，只改 message）
git commit --amend -m "TASK-4853 feat: 正确的描述"

# 如果需要同时补充 body
git commit --amend -m "TASK-4853 feat(mall): 新增骨架屏" -m "- 降低白屏感知"

# 修改更早的提交（交互式 rebase，谨慎使用）
git rebase -i HEAD~3  # pick → reword
```

> **禁止 `--no-verify` 绕过**。`--no-verify` 会跳过 commitlint 校验，导致不合规提交（错误 type、超长 header 等）进入仓库。任务号缺失只是 warning 不阻断，但其他规则（type-enum 等）仍是 error 会拒绝。

## 7. 多任务号处理

一条提交涉及多个 Jira 任务时：

```text
TASK-4853,TASK-4854 refactor(mall): 订单与售后流程统一重构
```

- 任务号逗号分隔，第一个任务号被 Jira CLI 工具用于主归档。
- 所有任务号都会被识别并分别归档。
- 逗号后可有可无空格（`TASK-4853,TASK-4854` 和 `TASK-4853, TASK-4854` 均可）。

## 8. 例外情况（ignores）

以下自动生成的提交不带任务号，但不会被拦截（`.commitlintrc.cjs` 的 `ignores` + `defaultIgnores`）：

| 类型 | 匹配规则 | 示例 |
| --- | --- | --- |
| Merge commit | `defaultIgnores`，以 `Merge ` 开头 | `Merge branch 'feat/xxx' into dev` |
| Revert commit | `defaultIgnores`，以 `Revert ` 开头 | `Revert "TASK-4853 feat: xxx"` |
| changesets version | `ignores`，包含 `version packages` | `chore(release): version packages` |
| RELEASING | `ignores`，以 `RELEASING:` 开头 | `RELEASING: v1.2.1` |

> 这些是自动化工具的提交，不涉及人工工时统计，无需任务号。

## 9. 输出格式

AI 生成 commit message 时的输出：

    ## Commit Message

    TASK-4853 feat(mall): 新增商品详情页骨架屏

    ## 任务号来源

    （说明任务号从哪里获取：用户指定 / 分支名推断）

    ## Type 判定

    （说明为什么选这个 type）

    ## Validation

    - [ ] header ≤ 120 字符
    - [ ] type 在白名单内
    - [ ] 任务号格式正确（大写 KEY-数字）

## 10. 检查清单

```text
[ ] 任务号：有则大写 Jira 任务号（推荐，非强制）
[ ] 任务号来源：非编造，来自用户 / 分支名（有任务号时）
[ ] type：单一、小写、在白名单内
[ ] scope：对齐模块名（可选）
[ ] subject：祈使句、无结尾句号、非空
[ ] header 长度：含任务号 ≤ 120 字符
[ ] body：细节已下沉（如有）
[ ] 无 --no-verify 绕过
```

## 11. 禁止事项

- 禁止编造任务号（必须从用户或分支名获取，无法获取时不带即可）。
- 禁止复合 type（如 `refactor & fix`）。
- 禁止建议使用 `--no-verify` 绕过校验。
- 禁止在 commit message 中使用 emoji。
- 禁止把任务号放在 type 之后（必须在最前面）。
- 禁止使用小写任务号（`saas-4853` 不被解析，需大写 `TASK-4853`）。

