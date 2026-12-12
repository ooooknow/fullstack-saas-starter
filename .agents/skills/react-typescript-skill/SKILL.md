---
name: react-typescript-skill
description: Use when writing, refactoring, or reviewing React 18/19 components, custom hooks, and TypeScript UI logic. Prevents derived-state useEffect bugs, memory leaks, unnecessary re-renders, and unsafe typing.
metadata:
  applicable_flavors: "react-nextjs,fullstack"
---

# React 19 + TypeScript 核心工程规范

## 1. 适用边界
- **适用**：编写或审查 `.tsx` 组件、`useXxx.ts` 自定义 Hooks、组件 Props/事件类型、客户端渲染性能与错误边界。
- **路由到其他 Skill**：Next.js RSC/SSR/路由处理读 `nextjs-app-router-skill/SKILL.md`；TanStack Query / Zustand / 表单读 `react-state-query-skill/SKILL.md`。

## 2. 铁律红线（违反即视为 Code Review 不通过）

1. **禁止用 `useEffect` 计算派生状态（Derived State Anti-Pattern）**
   - ❌ 错误：`useEffect(() => { setFiltered(list.filter(...)) }, [list, query])`（触发双倍渲染与陈旧帧闪烁）。
   - ✅ 正确：渲染期直接计算 `const filtered = list.filter(...)`（仅在计算复杂度高且依赖引用稳定时包 `useMemo`）。
2. **禁止用 `useEffect` 处理用户交互事件**
   - 用户点击、提交触发的请求与埋点必须写在 `onClick` / `onSubmit` 事件处理函数中，绝不通过“先 `setFlag(true)` 再在 `useEffect` 里监听 `flag` 发请求”绕弯。
3. **当 Props 变化需重置组件内部状态时，优先传 `key`**
   - 切换会话/文档（如 `<ChatPanel key={threadId} threadId={threadId} />`）直接靠 `key` 重建干净实例，禁止写满屏 `useEffect` 手动清空十几个 `useState`。
4. **副作用 100% 对称清理**
   - `useEffect` 内创建的 `setInterval`、`addEventListener`、`WebSocket`、`IntersectionObserver`、`fetch`（配 `AbortController`）必须返回 cleanup 函数，确保 React StrictMode 双挂载幂等无泄漏。
5. **TypeScript 严格类型契约**
   - 禁止 `any` / `as any`；未知外部输入使用 `unknown` + Zod 解析收窄。
   - 原生 HTML 包装组件使用 `React.ComponentProps<'button'>` 等继承语义属性，确保无障碍（`aria-*`、`disabled`、`type="button"` 防止表单内误触发 submit）。
   - 大数 ID（后端雪花 `int64`）全链路强制 `string`，禁止 `Number(id)` 导致精度丢失。

## 3. 组件拆分与架构约束

- **单一职责与行数阈值**：单个 `.tsx` 超过 **250 行** 或含 3 个以上独立领域区块时，拆分为容器组件（数据编排）+ 纯展示子组件 + `useXxx` 领域 Hook。
- **组合优于布尔 Props 爆炸**：当组件出现 `isCompact && showFooter && !isModal` 等超过 3 个模式开关时，改为 Compound Components（复合插槽组合）或显式 `variant` 联合类型。
- **禁止在组件函数体内动态定义子组件**：`function Parent() { function Child() { ... } }` 会导致每次父渲染都卸载并重建 `Child` DOM 与状态。
- **列表 `key` 红线**：动态增删/排序列表严禁用 `index` 作 `key`，必须使用稳定业务唯一键。
- **异常隔离**：富文本/Markdown/PDF/动态图表等第三方重渲染区域必须包裹局部 `ErrorBoundary`，防止单张卡片异常导致整页白屏。
- **Monorepo 混用 Next.js 与 Vite SPA 边界**：若同仓同时包含 Next.js 应用与纯 Vite React SPA（如管理后台），严禁在纯 Vite SPA 中误写 `'use client'`、`'use server'` 或导入 `next/*` 模块。

## 4. 自检清单（输出前核对）
- [ ] 新增的每一个 `useEffect` 是否确实在同步**外部系统**（DOM/订阅/网络），而非同步内部 state？
- [ ] 按钮在 `<form>` 内是否显式声明了 `type="button"` 或 `type="submit"`？
- [ ] 异步操作进行中是否具备 `isPending` 防连点保护与错误态回退？
