# Project Overview

> 来源：`CLAUDE.md`、`AGENTS.md`、`docs/guide/README.md`
> 最后校准：2026-06-30

## 项目定位

`<PROJECT_NAME>` 是基于 <FRAMEWORK> 的 <UI_FRAMEWORK> + TypeScript 跨端移动应用（示例源自 <MULTI_PLATFORM_STACK> 直播电商项目，接入者按实际重写）。项目服务 <BUSINESS_DOMAINS> 等业务。

## 技术栈

| 类别 | 技术 |
| --- | --- |
| 框架 | <FRAMEWORK> + <UI_FRAMEWORK> |
| 语言 | TypeScript |
| 构建 | Vite |
| 包管理 | pnpm |
| 状态 | <STATE_LIB> |
| HTTP | <HTTP_LIB> |
| UI | <UI_LIB> |
| 样式 | <CSS_SOLUTION> + CSS 变量主题 |
| IM | 腾讯云 TIM + <THIRD_PARTY_IM_SDK> |

## 目标平台

- H5
- 微信小程序：`MP-WEIXIN`
- Android/iOS：`APP-PLUS`
- 鸿蒙 App：`APP-HARMONY`
- 支付宝小程序：`MP-ALIPAY`
- 抖音小程序：`MP-TOUTIAO`

## 核心模块

- `src/api`：接口定义。
- `src/http`：<HTTP_LIB> 请求实例与拦截器。
- `src/store`：<STATE_LIB> store 与 <STORE_LAYER> 持久化。
- `src/pages`：主包页面。
- `src/<MODULES>/*`：业务模块。
- `src/hooks`：组合式业务逻辑。
- `src/services`：认证、IM、分享、支付、埋点（track，原 CLS）等业务服务。
- `src/schema`：配置驱动渲染（blockRegistry + codegen 覆盖页 `index.<project>.vue`）。
- `src/utils/nativeBridge`：平台能力收敛点之一。
- `config/projects/*`：多项目配置（目录化：saas / <PROJECT_NAMES>）。

## 核心链路

- 登录、认证、路由拦截。
- 商品、订单、支付、售后。
- 直播间、直播广场、直播数据、直播埋点。
- IM 登录、消息、未读管理。
- 分享、邀请码、口令、优惠券领取。
- 钱包、余额、营销管理、门店后台。

## AI 使用边界

- AI 可以辅助需求分析、代码实现、Review、发布检查和文档维护。
- 大中型或高风险需求先走 `.agents/sdd/` proposal / tasks / spec delta。
- 具体红线以 `.agents/rules/` 为准：基础边界见 `project-rules.md`，高风险链路见 `high-risk-rules.md`。
