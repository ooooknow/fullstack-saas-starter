# 月度 AI 复盘（<YYYY-MM>）

> 用法：每月初复制本模板，先跑 `pnpm ai:roi -- --month=<YYYY-MM> --baseline=<上月>` 生成高价值指标，再结合 `pnpm ai:metrics` 与人工观察填写。
> 归档：完成后存 `.agents/plans/retrospectives/<YYYY-MM>.md`（目录已存在）。
> 原则：度量看是否降低返工/缩短交付周期/提升门禁有效性，不以「AI 写了多少代码 / Token 消耗」为核心（古德哈特定律）。

## 1. 核心 ROI 指标

> 数据来自 `pnpm ai:roi`，复制其「核心指标」表；口径与局限照抄其第 3 节。

| 指标 | 本月 | 上月 | 变化 |
| :--- | :--- | :--- | :--- |
| 一次通过率 | | | |
| 交付周期 | | | |
| 交付周期缩短率 | — | — | |
| 门禁拦截率 | | | |

## 2. AI 使用与门禁概览

> 数据来自 `pnpm ai:metrics`（补充视角：事件分布与高频规则）。

- 总事件数：
- 阻断（block）数：
- 提醒（warning）数：

## 3. 有效收益

> AI 实际帮助解决的问题、节省的环节（具体到任务/PR）。

-

## 4. 高频违规（来自 ai-metrics TOP10）

> 复制 ai-metrics「高频违规 TOP10」表。

| 规则 | 次数 |
|------|------|
|  |  |

## 5. 主要问题

> AI 产出导致的返工、误判、漏检（附 PR/任务）。

-

## 6. 跨端问题

> H5/mp/App/鸿蒙专项缺陷、平台分支问题、生成文件误改次数。

-

## 7. 规则更新（回流闭环）

> 本月据高频问题更新的 `.agents/skills` / `.agents/workflows` / `.agents/rules`，并确认已 `pnpm check:adapters` 同步。

| 更新文件 | 解决的违规/问题 | 是否已同步两端 |
|----------|----------------|---------------|
|  |  |  |

## 8. 下月改进项

-

## 附：数据生成方式

```bash
pnpm ai:roi -- --month=YYYY-MM --baseline=YYYY-MM   # 高价值指标（一次通过率/交付周期/门禁拦截率）
pnpm ai:roi -- --month=YYYY-MM --json               # 结构化输出
pnpm ai:metrics              # 补充：事件分布
pnpm ai:metrics --month=YYYY-MM   # 指定月
```

数据源 `.agents/metrics/ai-events.log` 由 hooks 脚本自动写入（本地，已 gitignore，不入库）。
