# Enhancement: `seo`（公网 SEO 与社交分享元数据治理）

> **可选增强包**：仅公网可访问的面向用户 Web 产品 / 营销站 / SaaS 落地页启用；纯内网系统、管理后台单仓或纯后端服务无需安装。

## 安装方式

```bash
node init-template.mjs /path/to/project --enhancement=seo --yes
# 可与多语言/主题/AI 安全增强组合启用：
node init-template.mjs /path/to/project --enhancement=i18n,theme,seo,ai-safety --yes
```

## 包含能力

1. **`seo-governance` Skill**（`.agents/skills/seo-governance/SKILL.md`）：
   - 根 `metadataBase`、`title.template`、`description`、OpenGraph & Twitter Card 社交分享元数据；
   - `robots.ts`（显式禁止爬虫抓取 `/api`、`/login`、`/register` 及鉴权工作台路由）与 `sitemap.ts`（公开索引路由清单）；
   - 管理后台 SPA 强制注入 `<meta name="robots" content="noindex, nofollow" />`；
   - 语义化标题层级（每页单 `<h1>`，不跳级）与多语言 `hreflang` / `<html lang>` 对齐。
