---
name: dev-delivery-lifecycle
description: Jira 需求交付全流程编排（需求→检查→拆分→编码→验证→交付 6 阶段），集成 dev-requirement-breakdown/dev-development/dev-ponytail/dev-code-review/dev-bugfix。触发：需求交付/拆分开发/需求到代码/Jira交付/原型转任务/完整交付。
freedom: medium
---

# Jira 需求交付全流程技能 (Jira Delivery Lifecycle)

> **版本**: 1.6.0
> **依赖技能**: `dev-requirement-breakdown` + `dev-development` + `dev-ponytail` + `dev-code-review` + `dev-bugfix`
> **Jira 操作层**: 查询 / 建单 / 状态流转统一走 **<JIRA_TOOLKIT>**（MCP 读 + CLI 写，通道与凭据约定见 `.agents/workflows/jira-ops.md`；本技能内的 Jira 操作细节见 [references/jira-ops-integration.md](references/jira-ops-integration.md)）
> **编码哲学**: 🐴 **Ponytail 极简主义**（Phase 4 自动启用）

---

## 目录

- 技能概述 → 完整工作流（6 阶段）→ 详细执行步骤（Phase 1-6）→ 文件结构 → 技能关系 → 快速开始 → 注意事项 → 成功案例 → 版本历史

---

## 📋 技能概述

本技能实现从 **Jira 需求 → 原型分析 → 任务拆分 → 编码实现 → 自测验证 → Code Review → 人工自测 → 交付** 的完整闭环流程。

### 核心价值

| 痛点 | 解决方案 |
|------|---------|
| 原型与需求对不齐 | 原型内容逐项核对检查清单 |
| 任务拆分遗漏 | 标准化拆分模板 + 业务闭环检查 |
| 开发过程无标准 | 强制走 dev-development 工作流 |
| **代码过度设计** | 🐴 **Ponytail 极简主义**（懒惰阶梯 + 项目优先级） |
| 质量无保障 | Code Review + 自测 Checklist 双重保障 |
| 交付标准模糊 | 明确的交付标准文档 |

---

## 🔄 完整工作流（6阶段）

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Phase 1:       │───▶│  Phase 2:       │───▶│  Phase 3:       │
│  需求获取与分析  │    │  原型检查与      │    │  任务拆分与      │
│                 │    │  业务风险评估     │    │  创建           │
└─────────────────┘    └─────────────────┘    └─────────────────┘
        │                       │                       │
        ▼                       ▼                       ▼
   输入:                    检查:                   输出:
   · Jira地址               · 需求闭环              · 开发子任务列表
   · 原型地址               · 业务风险              · 工时预估
                           · 业务标准              · 自测任务
                                                   · Jira子任务链接
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Phase 4:       │───▶│  Phase 5:       │───▶│  Phase 6:       │
│  编码实现        │    │  质量验证        │    │  交付准备        │
│                 │    │                 │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
        │                       │                       │
        ▼                       ▼                       ▼
   执行:                   验证:                   产出:
   · dev-development        · 自测Checklist         · 交付报告
   · 按任务编码            · Code Review           · 人工自测指引
   · 单元测试              · Lint/TypeCheck        · 风险说明
```

---

---

> **详细规范**：完整章节（实现细节 / 示例 / 边界）见 [references/SKILL-core.md](references/SKILL-core.md)，按需读取，不要整篇加载。
