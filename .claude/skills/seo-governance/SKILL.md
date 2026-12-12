---
name: seo-governance
description: "公网 Web 产品 SEO、OpenGraph 社交分享卡片与爬虫协议治理规范（仅启用 seo 增强的项目生效）。约束 metadataBase、robots.ts、sitemap.ts、后台 noindex 与语义化标题层级。触发词：SEO、metadata、OpenGraph、OG、sitemap、robots、爬虫、收录、社交分享。"
metadata:
  applicable_flavors: "all"
---

# SEO & Metadata Governance（公网 SEO 与社交分享治理）

> **按需生效**：仅在 `.agents/stack-profile.json` 启用 `seo` 增强时适用；纯内网后台或无公网落地页的项目无需套用。

## 1. 公网应用四大必配项

1. **完整根 Metadata 与社交卡片**：
   - Next.js App Router 根 `layout.tsx` 必须配置 `metadataBase`（读取环境变量 `NEXT_PUBLIC_APP_URL` 并提供本地安全回退）、`title: { default, template }`、`description`、`openGraph` 与 `twitter`（`summary_large_image`）。
   - 公开落地页、定价页、文档页应提供独立的描述与 canonical URL；避免所有路由共用相同标题。
2. **爬虫访问边界（`robots.ts`）**：
   - 必须显式放行公开营销页，并 **`disallow` 鉴权工作台、登录/注册页与 `/api/` 接口**，防止私密或无意义参数页被收录。
   - **独立管理后台（Admin SPA）**：在 `index.html` `<head>` 强制添加 `<meta name="robots" content="noindex, nofollow" />`。
3. **站点地图（`sitemap.ts`）**：
   - 仅列出可匿名访问、返回 200 的公开核心页面，严禁将需要登录或动态私有 ID 路由写入 sitemap。
4. **语义化结构与多语言对齐**：
   - 每个页面仅包含 1 个主 `<h1>`，标题层级按 `h1 → h2 → h3` 顺序递进，不跳级；
   - 若同时启用 `i18n` 增强，需同步更新 `<html lang>` 与页面 `document.title`。

## 2. 交付前自检清单

- [ ] `layout.tsx` 是否配置了 `metadataBase`、`openGraph` 与 `twitter` 元数据？
- [ ] `robots.ts` 与 `sitemap.ts` 是否可正常构建并输出预期文本/XML？
- [ ] 管理后台与鉴权工作台是否已通过 `noindex` / `disallow` 防止爬虫误收录？
- [ ] 是否避免把敏感内部域名或 localhost 硬编码进生产 `sitemap`（应由 `NEXT_PUBLIC_APP_URL` 驱动）？
