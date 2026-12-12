---
name: react-state-query-skill
description: Use when managing server state with TanStack Query (React Query v5), client state with Zustand, or forms with React Hook Form + Zod in React/Next.js applications.
metadata:
  applicable_flavors: "react-nextjs,fullstack"
---

# React 状态分层与表单契约规范（TanStack Query + Zustand + RHF）

## 1. 状态三分法红线（严禁混用）

| 状态类别 | 唯一归属方案 | 严禁反模式 |
| :--- | :--- | :--- |
| **服务端远程状态**（列表/详情/权限/轮询） | **TanStack Query v5**（或 RSC 直出） | ❌ 严禁 `useEffect` 调接口再 `setStore` 塞进 Zustand 双份同步 |
| **跨组件全局 UI / 会话瞬态**（侧栏折叠/主题/编辑器草稿） | **Zustand v5**（按领域拆独立 Store） | ❌ 严禁把所有业务塞进单一巨型全局 Context 引发全树重渲染 |
| **单组件局部 UI / 表单态** | `useState` / **React Hook Form + Zod** | ❌ 严禁为十几个输入框手写受控 `onChange` 导致每次敲键整页重渲染 |

## 2. TanStack Query v5 强制约定

1. **集中维护 Query Key Factory**：按业务域导出结构化 Key 工厂（如 `spaceKeys.detail(spaceId)`、`spaceKeys.contents(spaceId, filters)`），禁止在各组件散落硬编码字符串数组 `['space', id]` 导致 `invalidateQueries` 漏失效。
2. **变更闭环**：`useMutation` 必须在 `onSuccess` 中精准 `invalidateQueries` 或做乐观更新（`onMutate` 保存快照 + `onError` 回滚 + `onSettled` 重新校验）。
3. **长耗时异步任务轮询**：对接后端异步解析任务（`PENDING / PROCESSING / READY / FAILED`）时，优先用 SSE 推送，或用 `refetchInterval: (query) => (isTerminal(query.state.data?.status) ? false : 2000)` 终态自动停轮询。

## 3. Zustand v5 与 SSR 水合安全

1. **强制原子 Selector 订阅**：必须写 `const isOpen = useUiStore((s) => s.sidebarOpen)`（多字段用 `useShallow`），禁止 `const store = useUiStore()` 无 selector 全量订阅导致无关字段变化触发重渲染。
2. **SSR Hydration Mismatch 防护**：在 Next.js 中使用 `persist`（`localStorage`）中间件时，服务端首帧与客户端水合帧必须一致（通过 `skipHydration` 或挂载后再应用持久化偏好），严禁服务端渲染期间直接读 `window.localStorage`。
3. **退出登录清理**：所有含用户态数据的 Store 必须暴露 `reset()` 方法，在登出或 401 失效时统一清空，防同浏览器切号串数据。

## 4. 表单与共享契约（React Hook Form + Zod）

- 优先直接复用全栈共享契约包（如 `@project/contract`）中的 `ZodSchema` 配合 `zodResolver(Schema)`，确保前后端字段名、必填项、长度上下限 **100% 同源零漂移**。
