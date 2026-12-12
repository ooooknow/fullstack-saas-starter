# `apps/mobile` — 移动端 App 扩展预留位

本模板遵循 **「逻辑与契约 100% 共享，UI 按平台解耦」** 原则：
- **直接复用**：`@starter/contract`（Zod 类型）、`@starter/api-client`（`Authorization: Bearer` 认证 + 单飞 401 刷新 + SSE 解析）、`@starter/i18n`（多语言字典）。
- **绝不强行复用**：不强套 `react-native-web` 共用 Web DOM UI 组件，保持原生交互体验。

## 按目标市场二选一初始化

1. **出海 / 原生 iOS + Android 体验优先（推荐 Expo React Native）**：
   ```bash
   npx create-expo-app@latest apps/mobile --template tabs
   # 在 package.json 加入 "@starter/contract": "workspace:*", "@starter/api-client": "workspace:*"
   ```
2. **国内市场 / 必须上微信小程序 + 鸿蒙 + App（选 uni-app Vue3）**：
   - 使用独立 `uni-app` 客户端直接消费 `apps/api` 的标准 OpenAPI 接口与 `Authorization: Bearer` 双 Token 认证。
