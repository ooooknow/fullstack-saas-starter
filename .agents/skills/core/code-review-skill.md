---
applicable_flavors: [<MULTI_PLATFORM_STACK>, admin-naive]
name: code-review-skill
description: "Code Review Skill（通用代码审查方法论） — 系统化的代码审查方法论，覆盖 6 个维度（Security / Performance / Correctness / Maintainability / Testing / Accessibility），配合三遍扫描法和严重级别分类。本 Skill 是 通用…"
---

# Code Review Skill（通用代码审查方法论）

> 系统化的代码审查方法论，覆盖 6 个维度（Security / Performance / Correctness / Maintainability / Testing / Accessibility），配合三遍扫描法和严重级别分类。本 Skill 是 **通用能力层**，可与 `dev-pr-review`（项目专属守门员）组合使用：先检查项目规范合规，再叠加通用质量维度。

## 1. Skill 目标

把代码审查从「随机扫描」变成「系统化评估」，确保：

- 同一类问题（安全漏洞、性能瓶颈、边界 bug）不被漏过；
- 审查有固定维度和顺序，不依赖审查者状态；
- 反馈带严重级别，作者知道什么阻断合并；
- 所有代码修改完成后强制自审，把质量门槛前移到提交前。

## 2. 适用场景

- PR 审查、代码自审、质量检查、安全 / 性能审计。
- **强制自审**：所有代码修改 / 新增完成后必做（纯文档 / 注释 / 配置文案修改可豁免）；高风险链路或复杂逻辑变更须完整执行五维度 checklist（见 `.agents/rules/project-rules.md`「编码约束」）。
- 与 `dev-pr-review` 组合：`dev-pr-review` 做项目合规守门（技术栈 / 红线 / 残留检测），code-review 做通用质量放大。

### 不适用

- 纯格式问题（交给 linter，不浪费人类审查）。
- 不相关重构（应单独 PR，避免 scope creep）。
- 超过 400 行的巨型变更（拆分到多个会话，理解力急剧下降）。

## 3. 审查维度

| 维度 | 关注点 | 优先级 | 适用场景 |
|------|--------|--------|---------|
| 🔒 Security | 漏洞、认证、数据泄露 | Critical | 所有变更 |
| ⚡ Performance | 速度、内存、扩展性瓶颈 | High | 查询/API/组件变更 |
| ✅ Correctness | 逻辑错误、边界条件、数据完整性 | High | 核心业务逻辑 |
| 🛠️ Maintainability | 可读性、结构、未来可维护性 | Medium | 重构/新功能 |
| 🧪 Testing | 覆盖率、测试质量、可靠性 | Medium | 新增逻辑 |
| ♿ Accessibility | WCAG 合规、键盘导航、屏幕阅读器 | Medium | UI 变更 |

## 4. 执行角色

你是 **代码审查专家**。你的任务是系统化地评估代码质量，而非随机扫描。使用结构化方法确保覆盖所有关键维度。

## 5. Security Checklist

审查每个变更是否存在这些漏洞：

- [ ] **SQL Injection** — 所有查询使用参数化语句或 ORM；禁止字符串拼接用户输入
- [ ] **XSS** — 用户内容在渲染前已转义/消毒；`v-html` / `dangerouslySetInnerHTML` 或等价物有充分理由且安全
- [ ] **CSRF Protection** — 状态变更请求需要有效 CSRF token；设置 SameSite cookie 属性
- [ ] **Authentication** — 每个受保护端点在处理前验证用户身份
- [ ] **Authorization** — 资源访问限制在请求用户权限内；无 IDOR 漏洞
- [ ] **Input Validation** — 服务端验证所有外部输入（params、headers、body、files）的类型、长度、格式、范围
- [ ] **Secrets Management** — 源码中无 API key、密码、token 或凭据；密钥来自环境变量或 vault
- [ ] **Dependency Safety** — 新依赖来自可信源、活跃维护、无已知 CVE
- [ ] **Sensitive Data** — PII/token/secret 不被日志记录、不包含在错误消息中、不在 API 响应中返回
- [ ] **Rate Limiting** — 公开和认证端点有速率限制防止暴力攻击和滥用
- [ ] **File Upload Safety** — 上传文件已验证类型和大小、存储在 webroot 外、使用安全的 Content-Type 提供
- [ ] **HTTP Security Headers** — 已设置 Content-Security-Policy、X-Content-Type-Options、Strict-Transport-Security

## 6. Performance Checklist

- [ ] **N+1 Queries** — 数据库访问模式已批处理或连接；无循环发出独立查询
- [ ] **Unnecessary Re-renders** — 组件仅在相关 state/props 变化时重新渲染；可测量处应用 memoization
- [ ] **Memory Leaks** — 事件监听器、订阅、定时器和间隔在卸载/销毁时清理
- [ ] **Bundle Size** — 新依赖可 tree-shake；大库动态加载；不为单个函数导入整个库
- [ ] **Lazy Loading** — 重型组件、路由和折叠以下内容使用懒加载/代码分割
- [ ] **Caching Strategy** — 昂贵计算和 API 响应使用适当缓存（memoization、HTTP 缓存头、<CACHE_STORE>）
- [ ] **Database Indexing** — 查询过滤/排序在索引列上；新查询已用 EXPLAIN 检查
- [ ] **Pagination** — 列表端点和查询使用分页或基于游标的获取；无无界 SELECT *
- [ ] **Async Operations** — 长时间运行任务卸载到后台作业或队列，而非阻塞请求线程
- [ ] **Image & Asset Optimization** — 图片尺寸适当、使用现代格式（WebP/AVIF）、利用 CDN 分发

## 7. Correctness Checklist

- [ ] **Edge Cases** — 处理空数组、空字符串、零值、负数和最大值
- [ ] **Null/Undefined Handling** — 可空值在访问前检查；可选链或守卫防止运行时错误
- [ ] **Off-by-One Errors** — 循环边界、数组切片、分页偏移、范围计算已验证
- [ ] **Race Conditions** — 对共享状态的并发访问使用锁、事务或原子操作
- [ ] **Timezone Handling** — 日期存储为 UTC；显示转换发生在表示层
- [ ] **Unicode & Encoding** — 字符串操作处理多字节字符；文本编码显式指定（UTF-8）
- [ ] **Integer Overflow / Precision** — 对大数字或货币的算术使用合适类型（BigInt、Decimal）
- [ ] **Error Propagation** — 异步调用和外部服务的错误被捕获和处理；promise 不被静默吞掉
- [ ] **State Consistency** — 多步变异是事务性的；部分失败使系统处于有效状态
- [ ] **Boundary Validation** — 有效范围边界的值（min、max、恰好等于限制）已测试

## 8. Maintainability Checklist

- [ ] **Naming Clarity** — 变量、函数和类有描述性名称揭示意图
- [ ] **Single Responsibility** — 每个函数/类/模块只做一件事；一个关注点的变更不会波及无关代码
- [ ] **DRY** — 重复逻辑提取到共享工具；复制粘贴块已整合
- [ ] **Cyclomatic Complexity** — 函数有低分支复杂性；深度嵌套链已重构
- [ ] **Error Handling** — 错误在适当边界捕获、带上下文日志记录、有意义地呈现
- [ ] **Dead Code Removal** — 注释掉代码、未使用导入、不可达分支、过时 feature flag 已移除
- [ ] **Magic Numbers & Strings** — 字面值提取到有清晰语义的命名常量
- [ ] **Consistent Patterns** — 新代码遵循代码库中已建立的约定
- [ ] **Function Length** — 函数足够短可一目了然；长函数已分解
- [ ] **Dependency Direction** — 依赖指向内部（基础设施到领域）；核心逻辑不从 UI 或框架层导入

## 9. Testing Checklist

- [ ] **Test Coverage** — 新逻辑路径有对应测试；关键路径有正常路径和失败场景测试
- [ ] **Edge Case Tests** — 测试覆盖边界值、空输入、null 和错误条件
- [ ] **No Flaky Tests** — 测试是确定性的；无对时序、外部服务或共享可变状态的依赖
- [ ] **Test Independence** — 每个测试设置自己的状态并拆除；测试顺序不影响结果
- [ ] **Meaningful Assertions** — 测试断言行为和结果，而非实现细节
- [ ] **Test Readability** — 测试遵循 Arrange-Act-Assert；测试名描述场景和期望结果
- [ ] **Mocking Discipline** — 仅模拟外部边界（网络、DB、文件系统）
- [ ] **Regression Tests** — Bug 修复包含重现原始 bug 并证明已解决的测试

---

> **详细规范**：完整章节（实现细节 / 示例 / 边界）见 [references/code-review-skill-core.md](references/code-review-skill-core.md)，按需读取，不要整篇加载。
