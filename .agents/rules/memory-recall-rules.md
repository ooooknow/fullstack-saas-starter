# Memory Recall Rules（团队记忆召回入口）

> `.agents/memory/` 是团队记忆真源（踩坑根因 / 非平凡决策 / 跨会话约束，进 git）。
> **没有任何工具会自动注入它**——Claude Code 读的是由 `pnpm ai:setup-adapters` 同步出去的私有镜像；CodeBuddy 自动加载的只有 `AGENTS.md` + `.codebuddy/rules/*` 及它自己的私有 Auto Memory。
> 所以「读」必须由入口规则显式触发，本文件就是那条规则。

## 读取（任务开始时）

1. 拿到任务先提取关键词：模块名 / 目录名 / 页面或组件名 / 接口名 / 报错原文 / 平台名（如 `<PLATFORM>`）。
2. `Grep pattern=<关键词> path=.agents/memory glob=*.md`（索引 `MEMORY.md` 会一并命中）。
3. 命中后 `Read` 相关的 1~2 条条目——**不是只看索引行**：索引行只是钩子，正文才有 Why 和修法。
4. 命中的条目若提到文件 / 函数 / 配置项，动手前先核实是否仍存在；条目与代码现状冲突时以代码为准，并顺手改掉或标注过期条目。

**不要整读 `MEMORY.md`**：它会随条目增长到几十 KB、数百行，单次读取会被截断且浪费上下文。

明确与仓库无关的任务（当前时间、纯翻译改写、一行 shell 命令）可跳过。

## 写入

| 内容 | 写哪 |
| :--- | :--- |
| 踩坑根因 / 非平凡决策 / 架构状态 / 团队都该知道的跨会话约束 | `.agents/memory/<slug>.md` + `MEMORY.md` 对应分组顶部加索引行（< 150 字符） |
| 用户画像 / 工作偏好 | 同类文件 frontmatter `metadata.type: user` / `feedback` |
| 已稳定成规范的结论 | 升级到 `.agents/project/` 或 `AGENTS.md`，不再只留 memory |

写完跑 `pnpm ai:memory-check`、`pnpm ai:setup-adapters`，再提示用户。

## 条目正文结构（实战沉淀）

生产项目验证有效的三段式——**根因 / 修法 / 关联**：

```markdown
---
name: <slug>
description: <一句话 hook，用于召回判断>
metadata:
  type: project   # user | feedback | project | reference
---

# <标题>

## 根因
<为什么会踩坑：触发条件 + 三链定位 + 真因，不是表象>

## 修法
<可复用的治理模式/修正步骤；带"坑"提示，如同类冲突、重名、路径覆盖>

## 关联
<相关 memory / 规则 / 工作流；[[slug]] 互链>
```

遇到「用户级 skill / 全局约定与项目规范冲突」时，记为一条独立可复用模式：**项目规则覆盖外部入口自带路径**——任何同类冲突都可套用。

## 反模式

- 整读 `MEMORY.md` 当作召回。
- 只看索引行就下结论、不读正文。
- 把一次性调试过程、git history 已有内容写进 memory。
- 引用条目里的文件/函数/flag 前不核实是否仍存在。
