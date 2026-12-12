# Planning Rules（任务计划与 SDD 适用边界）

> 来自生产项目的治理经验：计划停摆与"每改一次都跑全量测试"往往同源——触发条件写得太弱、分级口径没挂到全部工作流。
> 本规则定义何时必须建计划、计划放哪、以及 SDD 何时才值得启用。

## 1. 何时必须建 plan（分档硬规则）

**必建 plan**（满足任一）：

- 高风险链路（登录 / 支付 / 订单 / 钱包 / 优惠券 / 权限 / 全局 request·store）。
- 跨分包 / 跨端改动。
- 预计 > 3 个文件，或 PRD 级需求。
- 涉及契约层、生成物源头、多项目配置。

**可豁免**：单文件低风险 bugfix、纯文案 / 样式微调、纯文档。**豁免必须在产出中注明原因**。

DoD 硬项：**无 plan 且无豁免说明 = 未完成**。

## 2. plan 生命周期

```
.agents/plans/active/<scope>/<task>/   进行中
.agents/plans/archive/<scope>/         完成后归档
.agents/plans/retrospectives/          复盘
.agents/plans/tasks/                   任务台账
```

- plan 内容至少含：拟改文件清单（新增 / 修改 / 不手改生成文件）+ 验证方式 + 档位。
- 执行超出计划范围时，回到 plan 更新清单再继续，不静默扩范围。
- 完成后归档；复盘写入 retrospectives，值得长期保留的 why 再升级为 memory（见 `memory-recall-rules.md`）。

## 3. 外部入口产物路径覆盖红线

用户级 / 全局 skill 自带的产物路径（如某些 workflow 模板硬编码的 plan 目录）**一律被项目规则覆盖**。
任何"用户级 skill vs 项目规范"冲突，都是这条规则的实例：项目 `.agents/` 为唯一权威，外部入口只提供方法、不定义落点。

## 4. SDD 适用边界（重要：可选，非强制）

生产实践结论：SDD 由"强制创建"降级为**可选工具**——日常迭代走 `.agents/plans/` + 交付生命周期；**仅当真正需要规格化契约的跨端 / 高风险大变更时**才启用 `.spec-workflow/`。

**值得启用 SDD**：新业务模块 / 新分包能力、支付订单登录权限等链路、全局 request/token/storage/store、多项目配置与发布脚本、影响多端或多项目配置的重构。

**不必启用**：局部样式 / 文案、单文件低风险 bugfix、常规功能迭代（写 plan 即可）。

启用时：proposal → tasks → design → spec delta → 归档后更新 `specs/INDEX.md`。Hook 只提示缺失，**不自动创建或归档** change。

## 5. 反模式

- 触发条件写成"需要时可追踪"这类弱表述（AI 会自行豁免）。
- 分级口径只挂在 development 一条链上——bugfix / refactor 等高频场景读不到，导致每次改动都跑全量。
- 为满足规范而补建 SDD change（应为规格化需求服务，不为流程服务）。
- plan 完成后不归档、复盘不落盘。
