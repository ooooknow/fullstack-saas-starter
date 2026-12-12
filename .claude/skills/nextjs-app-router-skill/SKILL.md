---
name: nextjs-app-router-skill
description: Use when building or reviewing Next.js 14/15/16 App Router pages, layouts, Server Components, Client boundaries, Server Actions, Route Handlers, Middleware, or SSE AI streaming UI.
metadata:
  applicable_flavors: "react-nextjs,fullstack"
---

# Next.js 16 App Router 生产架构规范

## 1. Server / Client 组件边界铁律

1. **默认 Server Component（RSC），`'use client'` 下沉到叶子节点**
   - `page.tsx` 与 `layout.tsx` 保持为 Server Component，负责鉴权校验、SEO Metadata 与首屏并行取数。
   - 严禁在顶层 `layout.tsx` 或整个页面顶部直接标 `'use client'` 把整棵路由树退化为纯客户端大包；仅在需要 `useState` / 浏览器事件 / 浏览器专属 API 的最小交互组件标 `'use client'`。
2. **通过 `children` 插槽穿透保持 RSC 能力**
   - 客户端 Provider / 折叠侧边栏接收 `children: React.ReactNode` 时，其包裹的 `children` 依然可以在服务端渲染，无需把内部静态内容一并拖入客户端 Bundle。
3. **环境变量物理隔离（防密钥打入前端包）**
   - 仅非敏感公开配置允许使用 `NEXT_PUBLIC_*`；任何数据库 URL、LLM API Key、内部服务密钥严禁加 `NEXT_PUBLIC_` 前缀，服务端专属工具文件顶部引入 `import 'server-only'` 强制编译期防护。

## 2. 消灭请求瀑布流（Anti-Waterfall）与流式加载

- **并行取数**：同一页面互不依赖的多个异步请求必须使用 `const [user, spaces] = await Promise.all([getUser(), getSpaces()])`，禁止连续串行 `await`。
- **Suspense 渐进流式渲染**：慢速数据块（如统计图表、AI 推荐）拆分独立异步 Server Component 并包 `<Suspense fallback={<Skeleton />}>` 或路由级 `loading.tsx`，确保首屏核心框架 < 200ms 秒开。
- **Next.js 16 异步动态 API 注意事项**：在 Next.js 16 中 `params`、`searchParams`、`cookies()`、`headers()` 均为异步 Promise，必须 `const { id } = await params` 解包，勿按旧版同步属性直接读取。

## 3. Server Actions、Route Handlers 与 Middleware 规范

- **把 Server Actions 当公开 HTTP POST 对待**：任何 `'use server'` 函数入口第一步必须：① 校验当前登录会话与租户/资源归属权限（防越权 IDOR）；② 使用 Zod Schema 校验入参。绝不因为它在组件旁调用就跳过鉴权！
- **AI / SSE 流式接口一律走 Route Handlers (`app/api/.../route.ts`) 或独立后端服务**：
  - Server Actions 不适合长连接 SSE Token 流；
  - 前端消费 SSE 统一使用 `fetch` + `response.body.getReader()` + `TextDecoder({ stream: true })`（注意用行缓冲处理跨 chunk 截断的 `data:` 帧）+ **`AbortController`（用户点击停止或组件卸载时立即 `abort()`）**。
- **Middleware 保持极轻量**：`middleware.ts` 仅做多语言路由重写、轻量 Token 存在性/过期跳转与安全响应头注入，严禁在 Edge Middleware 内查重型数据库或引入大体积 Node 原生包。
- **路由级容错边界（必配）**：应用根路由必须提供 `error.tsx`、`global-error.tsx` 与 `not-found.tsx`，避免运行时异常或无效路径回退到默认英文白屏页；且须遵守项目启用的 `i18n` 与 `theme` 语义 Token 规范。

## 4. 自检清单
- [ ] `'use client'` 是否处于组件树最底层的交互节点？
- [ ] 是否存在无依赖关系的连续 `await` 请求瀑布流？
- [ ] SSE 流式组件卸载或切换会话时是否调用了 `abortController.abort()`？
- [ ] 根路由是否已配齐 `error.tsx`、`global-error.tsx` 与 `not-found.tsx`？
