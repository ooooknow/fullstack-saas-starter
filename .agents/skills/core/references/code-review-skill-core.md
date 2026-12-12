# code-review-skill — 详细规范

> 从主文件拆出的完整细节。主文件保留红线与路由，按需读取本文件。

## 10. Review Process（三遍扫描法）

分三遍工作。不要试图一次抓住所有问题。

| 遍次 | 重点 | 时间 | 寻找什么 |
|------|-------|------|---------|
| First | 高层结构 | 2-5 min | 架构适配、文件组织、API 设计、整体方法 |
| Second | 逐行细节 | Bulk | 逻辑错误、安全问题、性能问题、边界情况 |
| Third | 边界情况与加固 | 5 min | 失败模式、并发、边界值、缺失测试 |

### First Pass (2-5 分钟)

1. 阅读 PR 描述和关联 issue
2. 扫描文件列表 — 变更范围是否合理？
3. 检查整体方法 — 这是问题的正确解决方案吗？
4. 验证变更不会引入架构漂移

### Second Pass (主要审查时间)

1. 从上到下阅读每个文件 diff
2. 对照上方 checklist 检查每个函数变更
3. 验证每个 I/O 边界的错误处理
4. 标记任何让你停顿的内容 — 相信直觉

### Third Pass (5 分钟)

1. 思考生产环境中可能出什么问题
2. 检查你标记的代码路径是否缺少测试
3. 验证回滚安全性 — 此变更能否无损回滚？
4. 如需要确认文档和 changelog 已更新

## 11. Severity Levels（严重级别分类）

按严重级别分类每条评论，让作者知道什么阻断合并。

| Level | Label | Meaning | Blocks Merge? |
|-------|-------|---------|---------------|
| Critical | `[CRITICAL]` | 安全漏洞、数据丢失或生产崩溃 | Yes |
| Major | `[MAJOR]` | Bug、逻辑错误或显著性能回归 | Yes |
| Minor | `[MINOR]` | 可降低未来维护成本的改进建议 | No |
| Nitpick | `[NIT]` | 风格偏好、命名建议或琐碎清理 | No |

**始终在你的评论前加上严重级别标签。这消除了重要性的歧义。**

## 12. Giving Feedback（反馈原则）

### Principles

- **Be specific** — 指向确切行并解释问题，不只是「这是错的」
- **Explain why** — 陈述风险或后果，而不只是规则
- **Suggest a fix** — 尽可能提供具体替代方案或代码片段
- **Ask, don't demand** — 对主观点使用提问：「你觉得...怎么样？」
- **Acknowledge good work** — 称赞干净解决方案、巧妙优化或彻底测试
- **Separate blocking from non-blocking** — 使用严重级别标签让作者知道重点

### Example Comments

**Bad:**
> This is wrong. Fix it.

**Good:**
> `[MAJOR]` This query interpolates user input directly into the SQL string (line 42), which is vulnerable to SQL injection. Consider using a parameterized query:
> ```sql
> SELECT * FROM users WHERE id = $1
> ```

**Bad:**
> Why didn't you add tests?

**Good:**
> `[MINOR]` The new `calculateDiscount()` function has a few branching paths — could we add tests for the zero-quantity and negative-price edge cases to prevent regressions?

**Bad:**
> I would have done this differently.

**Good:**
> `[NIT]` This works well. An alternative approach could be extracting the retry logic into a shared `withRetry()` wrapper — but that's optional and could be a follow-up.

## 13. Review Anti-Patterns（审查反模式）

避免这些常见陷阱，它们浪费时间并损害团队信任：

| Anti-Pattern | Description |
|--------------|-------------|
| **Rubber-Stamping** | 未阅读即批准。制造虚假信心并放过 bug |
| **Bikeshedding** | 花 30 分钟辩论变量名而忽略竞态条件 |
| **Blocking on Style** | 因 linter 应自动强制执行的格式拒绝批准 |
| **Gatekeeping** | 要求你个人偏好方案而提交的正确 |
| **Drive-by Reviews** | 留一条模糊评论后消失。承诺跟进到底 |
| **Scope Creep Reviews** | 请求不相关重构应是单独 PR |
| **Stale Reviews** | 让 PR 停留数天。24 小时内 review 或移交他人 |
| **Emotional Language** | 「这很糟」或「明显错的」。批评代码而非人 |

## 14. NEVER Do（禁止行为）

1. **NEVER approve without reading every changed line** — rubber-stamping 比 no review 更糟
2. **NEVER block a PR solely for style preferences** — 使用 linter；人类审查逻辑
3. **NEVER leave feedback without a severity level** — 歧义导致浪费周期
4. **NEVER request changes without explaining why** — 「fix this」教不了任何东西
5. **NEVER review more than 400 lines in one sitting** — 理解力急剧下降；拆分大型 PR 到多个会话
6. **NEVER skip the security checklist** — 一个漏掉的漏洞抵得上一百个风格 nit
7. **NEVER make it personal** — 审查代码而非编码者；假设善意

## 15. 与 dev-pr-review 组合使用

当执行完整 PR Review 时，建议组合方式：

```
┌──────────────────────────────────────────────┐
│           完整 PR Review 流程                 │
├──────────────────────────────────────────────┤
│                                              │
│  Step 1: dev-pr-review (项目守门员)            │
│    ↓                                         │
│    • 项目红线扫描                             │
│    • 技术栈合规 (<HTTP_LIB>/<UI_LIB>)        │
│    • 残留模式检测                             │
│    • 高风险链路标记                           │
│    • 生成交付物报告                           │
│                                              │
│  Step 2: code-review (质量放大器)             │
│    ↓                                         │
│    • Security Checklist (API/认证变更时)      │
│    • Performance Checklist (查询/渲染变更时)   │
│    • Correctness Checklist (核心逻辑变更时)    │
│    • Maintainability Checklist (重构/新模块)   │
│                                              │
│  Step 3: 合并输出                            │
│    → review-report.md                        │
│    → 含 Summary / Changed Files / Risks /    │
│      Tests / Human Review Focus              │
│                                              │
└──────────────────────────────────────────────┘
```

**适用时机**（见 `.agents/rules/project-rules.md`「编码约束」）：
- `dev-pr-review`：**必做**，确保符合团队规范
- `code-review`：**必做**，所有代码修改 / 新增完成后强制自审（纯文档 / 注释 / 配置文案修改可豁免）；高风险链路或复杂逻辑变更须完整执行五维度 checklist

## 16. 关联

- 命令入口：`dev-code-review`（薄 adapter，提供 `/dev-code-review` 命令 + 触发词路由，见 `.agents/skills/dev-code-review/SKILL.md`）
- 项目守门员：`dev-pr-review` → `.agents/workflows/pr-review.md`
- 强制自审约束：`.agents/rules/project-rules.md`「编码约束」
- DoD 联动：`workflows/development.md` §10/§13、`bugfix.md` §13、`refactor.md` §8、`hooks/validation-checklist.md` Stop 检查

