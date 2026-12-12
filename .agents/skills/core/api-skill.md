---
applicable_flavors: [<FRAMEWORK>, admin-naive]
name: api-skill
description: "API Skill — 本 Skill 用于规范本项目 API 接口封装、<HTTP_LIB> 请求调用、接口类型、错误处理、Token 链路、上传下载、分页和 API Review。"
---

# API Skill

## 1. Skill 目标

本 Skill 用于规范本项目 API 接口封装、<HTTP_LIB> 请求调用、接口类型、错误处理、Token 链路、上传下载、分页和 API Review。

本项目请求层不是通用 `request.ts` 模板，而是：

```text
<HTTP_LAYER>       <HTTP_LIB> HTTP 实例
src/http/interceptor.ts 请求拦截器
src/api/                业务 API 函数
src/typings/            手写业务类型
src/types/              自动生成类型，不手改
```

AI 必须遵守：页面和组件不直接调用 `原生请求`，业务请求统一通过 `src/api/*` 和 `http` 实例。

## 2. 适用场景

- 新增 API。
- 修改 API 参数或返回。
- 接口联调。
- 分页接口。
- 上传 / 下载接口。
- 登录、Token、权限相关接口。
- 支付、订单、钱包、优惠券、退款接口。
- API 类型治理。
- API Review。

### 不适用

- 状态管理与持久化 → `<STATE_LIB>-skill.md`
- UI 层错误展示、空态、loading 样式 → `ui-style-skill.md`
- 组件 Props / Emits / Slots 约束 → `component-skill.md`
- 上传 / 下载的原生能力适配 → `nativebridge-skill.md`

## 3. 本项目 API 结构

API 文件：

```text
src/api/login.ts
src/api/home.ts
src/api/live.ts
src/api/im.ts
src/api/message.ts
src/api/goods.ts
src/api/order.ts
src/api/afterSaleOrder.ts
src/api/coupon.ts
src/api/marketing.ts
src/api/money.ts
src/api/app.ts
...
```

类型文件：

```text
src/typings/                 手写业务类型
src/typings/shared/          跨域共享类型
src/typings/auth/
src/typings/mall/
src/typings/live/
src/typings/liveExtend/
src/typings/marketing/
src/typings/home/
src/types/                   自动生成，不手改
```

HTTP 层：

```text
<HTTP_LAYER>
src/http/types.ts
src/http/tools/enum.ts
src/http/tools/queryString.ts
```

## 4. 基础规则

1. 页面、组件、hook 不直接调用 `原生请求`。
2. API 函数必须放在 `src/api/` 对应业务域文件。
3. API 函数使用 `<HTTP_CALLER>.get<T>`、`<HTTP_CALLER>.post<T>`、`http.Put<T>`、`http.Delete<T>`。
4. API 返回类型禁止 `any`。
5. 手写业务类型放 `src/typings/`，不放 `src/types/`。
6. `src/types/` 为生成文件，不手改。
7. 不在调用方手写 token、baseURL、401 跳登录。
8. 不为新接口默认开启 GET 缓存。
9. 修改 `<HTTP_LAYER>`、token、登录失效链路必须标记 High Risk。
10. 支付、订单、钱包、优惠券、退款接口必须人工 Review。

## 5. <HTTP_LIB> 调用规范

示例：

```ts
import { http } from '@/http/<HTTP_LIB>'
import type { GoodsDetailVO } from '@/typings/mall'

export function getGoodsDetail(id: string) {
  return <HTTP_CALLER>.get<GoodsDetailVO>(`/goods/${id}`)
}
```

POST 示例：

```ts
export interface SubmitOrderParams {
  addressId: string
  goodsList: OrderGoodsItem[]
}

export function submitOrder(data: SubmitOrderParams) {
  return <HTTP_CALLER>.post<SubmitOrderResult>('/order/submit', data)
}
```

规则：

- 查询使用 `<HTTP_CALLER>.get<T>`。
- 提交使用 `<HTTP_CALLER>.post<T>`。
- 参数类型必须明确。
- 返回类型必须明确。
- API 函数只做请求封装，不写页面 UI 逻辑。

---

> **详细规范**：完整章节（实现细节 / 示例 / 边界）见 [references/api-skill-core.md](references/api-skill-core.md)，按需读取，不要整篇加载。
