export type Locale = "zh" | "zh-HK" | "en";
export type MessageParams = Record<string, string | number>;

export const DEFAULT_LOCALE: Locale = "zh";
export const SUPPORTED_LOCALES = ["zh", "zh-HK", "en"] as const;

export const LOCALE_LABELS: Record<Locale, string> = {
  zh: "简体中文",
  "zh-HK": "繁體中文",
  en: "English",
};

export const HTML_LANG_MAP: Record<Locale, string> = {
  zh: "zh-CN",
  "zh-HK": "zh-HK",
  en: "en",
};

export function isLocale(value: unknown): value is Locale {
  return value === "zh" || value === "zh-HK" || value === "en";
}

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const lower = raw.toLowerCase();
  if (lower.startsWith("zh-hk") || lower.startsWith("zh-tw") || lower.startsWith("zh-hant")) {
    return "zh-HK";
  }
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("zh")) return "zh";
  return DEFAULT_LOCALE;
}

import { adminEn, adminZh, adminZhHK } from "./admin.js";

export const zh = {
  "app.title": "Full-Stack SaaS Starter",
  "app.brand": "SaaS Starter",
  "app.documentTitle": "Full-Stack SaaS Starter — 全栈商业基座",
  "app.adminDocumentTitle": "运营管理后台",
  "app.platformBadge": "PC + H5 响应式",
  "app.tagline": "AI-Native 全栈副业母版（PC / H5 / Admin / App 就绪）",
  "app.subtitle":
    "Next.js 16 App Router 响应式一体（PC 桌面工作台 + H5 移动适配），与 Fastify 5 + Drizzle 后端及 Vite 8 独立运营后台 100% 共享 Zod 4 契约。",
  "app.footer":
    "Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 16 · Tailwind 4 · Biome 2",
  "home.enterDashboard": "进入控制台",
  "home.demoLogin": "登录体验",
  "home.stackTitle": "商业全栈底座已就绪（B1 + B2 + B3.2）",
  "home.stackItem1": "@app/contract — Zod 4 契约与错误码真源",
  "home.stackItem2": "@app/api-client — 单飞 401 刷新锁 + GET/POST SSE 帧解析",
  "home.stackItem3": "@app/ui — 统一设计令牌 + 可折叠侧边栏 + 商业组件套件",
  "home.stackItem4": "Auth + Lua 配额 + Storage Port + AI SDK v7 + SSRF 安全抓取 + BullMQ/SSE",

  "nav.home": "首页",
  "nav.dashboard": "工作台",
  "nav.pricing": "定价",
  "common.backHome": "← 返回首页",
  "common.returnHome": "返回产品首页",
  "common.refresh": "刷新",
  "common.retry": "重试",
  "common.loadFailed": "加载失败",
  "common.requestFailed": "发生错误，请稍后重试。",
  "errorPage.badge": "页面异常",
  "errorPage.title": "页面暂时遇到了一点问题",
  "errorPage.desc": "我们已拦截本次异常以避免白屏。您可以点击重试，或返回首页继续使用。",
  "errorPage.retry": "重试当前页面",
  "notFound.title": "页面不存在或已被移动",
  "notFound.desc": "您访问的链接可能已失效，请检查地址或返回首页。",
  "common.switchLanguage": "选择语言",
  "theme.switch": "切换颜色主题",
  "theme.light": "浅色",
  "theme.dark": "深色",
  "theme.system": "跟随系统",
  "common.collapseSidebar": "收回侧边栏",
  "common.expandSidebar": "展开侧边栏",
  "common.openMenu": "打开导航菜单",
  "common.closeMenu": "关闭导航",
  "common.closeBackdrop": "关闭侧边栏",

  "plan.FREE": "Free 计划",
  "plan.PRO": "Pro 计划",
  "role.USER": "普通用户",
  "role.ADMIN": "管理员",

  "auth.login": "登录",
  "auth.register": "注册",
  "auth.logout": "退出登录",
  "auth.loginSubtitle": "双 Token 会话：HttpOnly Cookie + 单飞 401 自动续期",
  "auth.registerTitle": "创建账号",
  "auth.registerSubtitle": "快速开启你的全栈 SaaS 工作空间",
  "auth.emailLabel": "邮箱地址",
  "auth.passwordLabel": "密码",
  "auth.passwordPlaceholder": "至少 8 位字符",
  "auth.nicknameLabel": "昵称",
  "auth.nicknameHint": "选填",
  "auth.nicknamePlaceholder": "例如：Alex",
  "auth.invalidEmail": "请输入合法邮箱地址",
  "auth.invalidPasswordMin": "密码长度至少 8 位",
  "auth.invalidPasswordRange": "密码长度需在 8–72 位之间",
  "auth.invalidNickname": "昵称长度超出限制",
  "auth.loginSuccess": "登录成功",
  "auth.loginFailed": "邮箱或密码错误",
  "auth.registerSuccess": "账号创建成功",
  "auth.registerFailed": "注册失败，请检查输入信息",
  "auth.registerSubmit": "创建账号",
  "auth.noAccount": "还没有账号？",
  "auth.goRegister": "立即注册",
  "auth.hasAccount": "已有账号？",
  "auth.goLogin": "去登录",

  "dashboard.workspaceOverview": "工作台概览",
  "dashboard.welcome": "欢迎回来，{name}",
  "dashboard.subtitle": "统一 Tailwind v4 设计令牌、可折叠侧边栏外壳与 Redis 原子配额监控。",
  "dashboard.refreshedToast": "已刷新配额数据",
  "dashboard.proPlanTitle": "Pro 计划",
  "dashboard.dailyQuotasTitle": "每日配额",
  "dashboard.proUnlimitedDesc": "当前工作空间已解锁无限配额。",
  "dashboard.defaultMember": "成员",
  "dashboard.statPlan": "当前套餐",
  "dashboard.statRole": "访问角色",
  "dashboard.statRoleHint": "RBAC 权限隔离工作空间",
  "dashboard.statConsumed": "今日已用配额",
  "dashboard.statScopesHint": "{count} 项生效配额策略",
  "dashboard.quotaTableTitle": "每日配额策略",
  "dashboard.quotaEmpty": "暂无配额策略配置",
  "dashboard.colScope": "策略维度",
  "dashboard.colUsed": "已用",
  "dashboard.colRemaining": "剩余",
  "dashboard.unlimited": "不限",

  "admin.title": "运营管理后台",
  "admin.badge": "管理后台",
  "admin.users": "用户与会员",
  "admin.usersDesc": "管理注册用户、人工升级 Pro 套餐与配额查询",
  "admin.billing": "订单与支付日志",
  "admin.billingDesc": "审查 Stripe / 微信支付 Webhook 幂等日志",
  "admin.queues": "异步队列监控",
  "admin.queuesDesc": "监控 BullMQ 异步任务队列与失败任务重试",
} as const;

export type MessageKey = keyof typeof zh | keyof typeof adminZh;

export const zhHK: Record<string, string> = {
  "app.title": "Full-Stack SaaS Starter",
  "app.brand": "SaaS Starter",
  "app.documentTitle": "Full-Stack SaaS Starter — 全棧商業基座",
  "app.adminDocumentTitle": "營運管理後台",
  "app.platformBadge": "PC + H5 響應式",
  "app.tagline": "AI-Native 全棧副業母版（PC / H5 / Admin / App 就緒）",
  "app.subtitle":
    "Next.js 16 App Router 響應式一體（PC 桌面工作台 + H5 移動適配），與 Fastify 5 + Drizzle 後端及 Vite 8 獨立營運後台 100% 共享 Zod 4 契約。",
  "app.footer":
    "Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 16 · Tailwind 4 · Biome 2",
  "home.enterDashboard": "進入控制台",
  "home.demoLogin": "登錄體驗",
  "home.stackTitle": "商業全棧底座已就緒（B1 + B2 + B3.2）",
  "home.stackItem1": "@app/contract — Zod 4 契約與錯誤碼真源",
  "home.stackItem2": "@app/api-client — 單飛 401 刷新鎖 + GET/POST SSE 幀解析",
  "home.stackItem3": "@app/ui — 統一設計令牌 + 可折疊側邊欄 + 商業組件套件",
  "home.stackItem4": "Auth + Lua 配額 + Storage Port + AI SDK v7 + SSRF 安全抓取 + BullMQ/SSE",

  "nav.home": "首頁",
  "nav.dashboard": "工作台",
  "nav.pricing": "定價",
  "common.backHome": "← 返回首頁",
  "common.returnHome": "返回產品首頁",
  "common.refresh": "刷新",
  "common.retry": "重試",
  "common.loadFailed": "載入失敗",
  "common.requestFailed": "發生錯誤，請稍後重試。",
  "errorPage.badge": "頁面異常",
  "errorPage.title": "頁面暫時遇到了一點問題",
  "errorPage.desc": "我們已攔截本次異常以避免白屏。您可以點擊重試，或返回首頁繼續使用。",
  "errorPage.retry": "重試目前頁面",
  "notFound.title": "頁面不存在或已被移動",
  "notFound.desc": "您訪問的連結可能已失效，請檢查地址或返回首頁。",
  "common.switchLanguage": "選擇語言",
  "theme.switch": "切換顏色主題",
  "theme.light": "淺色",
  "theme.dark": "深色",
  "theme.system": "跟隨系統",
  "common.collapseSidebar": "收回側邊欄",
  "common.expandSidebar": "展開側邊欄",
  "common.openMenu": "打開導航選單",
  "common.closeMenu": "關閉導航",
  "common.closeBackdrop": "關閉側邊欄",

  "plan.FREE": "Free 計劃",
  "plan.PRO": "Pro 計劃",
  "role.USER": "普通用戶",
  "role.ADMIN": "管理員",

  "auth.login": "登錄",
  "auth.register": "註冊",
  "auth.logout": "退出登錄",
  "auth.loginSubtitle": "雙 Token 會話：HttpOnly Cookie + 單飛 401 自動續期",
  "auth.registerTitle": "創建賬號",
  "auth.registerSubtitle": "快速開啟你的全棧 SaaS 工作空間",
  "auth.emailLabel": "郵箱地址",
  "auth.passwordLabel": "密碼",
  "auth.passwordPlaceholder": "至少 8 位字符",
  "auth.nicknameLabel": "暱稱",
  "auth.nicknameHint": "選填",
  "auth.nicknamePlaceholder": "例如：Alex",
  "auth.invalidEmail": "請輸入合法郵箱地址",
  "auth.invalidPasswordMin": "密碼長度至少 8 位",
  "auth.invalidPasswordRange": "密碼長度需在 8–72 位之間",
  "auth.invalidNickname": "暱稱長度超出限制",
  "auth.loginSuccess": "登錄成功",
  "auth.loginFailed": "郵箱或密碼錯誤",
  "auth.registerSuccess": "賬號創建成功",
  "auth.registerFailed": "註冊失敗，請檢查輸入信息",
  "auth.registerSubmit": "創建賬號",
  "auth.noAccount": "還沒有賬號？",
  "auth.goRegister": "立即註冊",
  "auth.hasAccount": "已有賬號？",
  "auth.goLogin": "去登錄",

  "dashboard.workspaceOverview": "工作台概覽",
  "dashboard.welcome": "歡迎回來，{name}",
  "dashboard.subtitle": "統一 Tailwind v4 設計令牌、可折疊側邊欄外殼與 Redis 原子配額監控。",
  "dashboard.refreshedToast": "已刷新配額數據",
  "dashboard.proPlanTitle": "Pro 計劃",
  "dashboard.dailyQuotasTitle": "每日配額",
  "dashboard.proUnlimitedDesc": "目前工作空間已解鎖無限配額。",
  "dashboard.defaultMember": "成員",
  "dashboard.statPlan": "目前套餐",
  "dashboard.statRole": "訪問角色",
  "dashboard.statRoleHint": "RBAC 權限隔離工作空間",
  "dashboard.statConsumed": "今日已用配額",
  "dashboard.statScopesHint": "{count} 項生效配額策略",
  "dashboard.quotaTableTitle": "每日配額策略",
  "dashboard.quotaEmpty": "暫無配額策略配置",
  "dashboard.colScope": "策略維度",
  "dashboard.colUsed": "已用",
  "dashboard.colRemaining": "剩餘",
  "dashboard.unlimited": "不限",

  "admin.title": "營運管理後台",
  "admin.badge": "管理後台",
  "admin.users": "用戶與會員",
  "admin.usersDesc": "管理註冊用戶、人工升級 Pro 套餐與配額查詢",
  "admin.billing": "訂單與支付日誌",
  "admin.billingDesc": "審查 Stripe / 微信支付 Webhook 冪等日誌",
  "admin.queues": "非同步隊列監控",
  "admin.queuesDesc": "監控 BullMQ 非同步任務隊列與失敗任務重試",
};

export const en: Record<string, string> = {
  "app.title": "Full-Stack SaaS Starter",
  "app.brand": "SaaS Starter",
  "app.documentTitle": "Full-Stack SaaS Starter — Commercial SaaS Baseline",
  "app.adminDocumentTitle": "Operations Console",
  "app.platformBadge": "PC + Mobile",
  "app.tagline": "AI-Native Full-Stack Monorepo (PC / H5 / Admin / App Ready)",
  "app.subtitle":
    "Responsive Next.js 16 App Router (PC + H5) sharing 100% Zod 4 contracts with a Fastify 5 + Drizzle backend and standalone Vite 8 Admin SPA.",
  "app.footer":
    "Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 16 · Tailwind 4 · Biome 2",
  "home.enterDashboard": "Open Workspace",
  "home.demoLogin": "Sign in Demo",
  "home.stackTitle": "Commercial SaaS Baseline Ready (B1 + B2 + B3.2)",
  "home.stackItem1": "@app/contract — Single source of truth for Zod 4 schemas & error codes",
  "home.stackItem2": "@app/api-client — Single-flight 401 refresh lock & GET/POST SSE parser",
  "home.stackItem3": "@app/ui — Unified design tokens, collapsible sidebar & UI primitives",
  "home.stackItem4": "Auth + Lua quotas + Storage Port + AI SDK v7 + SSRF guard + BullMQ/SSE",

  "nav.home": "Home",
  "nav.dashboard": "Workspace",
  "nav.pricing": "Pricing",
  "common.backHome": "← Back home",
  "common.returnHome": "Back to home",
  "common.refresh": "Refresh",
  "common.retry": "Retry",
  "common.loadFailed": "Failed to load",
  "common.requestFailed": "An error occurred, please try again later.",
  "errorPage.badge": "Something went wrong",
  "errorPage.title": "This page ran into an unexpected error",
  "errorPage.desc":
    "We caught the error safely so your session stays intact. Try reloading this view or return home.",
  "errorPage.retry": "Try again",
  "notFound.title": "Page not found",
  "notFound.desc": "The link you followed may be broken or the page may have moved.",
  "common.switchLanguage": "Choose Language",
  "theme.switch": "Switch color theme",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "System",
  "common.collapseSidebar": "Collapse Sidebar",
  "common.expandSidebar": "Expand Sidebar",
  "common.openMenu": "Open navigation menu",
  "common.closeMenu": "Close navigation",
  "common.closeBackdrop": "Close sidebar backdrop",

  "plan.FREE": "Free Plan",
  "plan.PRO": "Pro Plan",
  "role.USER": "Member",
  "role.ADMIN": "Admin",

  "auth.login": "Sign In",
  "auth.register": "Get Started",
  "auth.logout": "Sign out",
  "auth.loginSubtitle": "Dual-token session with HttpOnly Cookie & single-flight 401 refresh",
  "auth.registerTitle": "Create account",
  "auth.registerSubtitle": "Start building your SaaS workspace",
  "auth.emailLabel": "Email",
  "auth.passwordLabel": "Password",
  "auth.passwordPlaceholder": "At least 8 characters",
  "auth.nicknameLabel": "Nickname",
  "auth.nicknameHint": "Optional",
  "auth.nicknamePlaceholder": "Jane Doe",
  "auth.invalidEmail": "Please enter a valid email",
  "auth.invalidPasswordMin": "Password must be at least 8 characters",
  "auth.invalidPasswordRange": "Password must be 8–72 characters",
  "auth.invalidNickname": "Nickname is too long",
  "auth.loginSuccess": "Signed in",
  "auth.loginFailed": "Invalid email or password",
  "auth.registerSuccess": "Account created",
  "auth.registerFailed": "Registration failed",
  "auth.registerSubmit": "Create account",
  "auth.noAccount": "No account yet?",
  "auth.goRegister": "Create an account",
  "auth.hasAccount": "Already have an account?",
  "auth.goLogin": "Sign in",

  "dashboard.workspaceOverview": "Workspace Overview",
  "dashboard.welcome": "Welcome back, {name}",
  "dashboard.subtitle":
    "Unified Tailwind v4 Design Tokens, collapsible sidebar shell, and atomic Redis quota snapshot.",
  "dashboard.refreshedToast": "Quota metrics refreshed",
  "dashboard.proPlanTitle": "Pro Plan",
  "dashboard.dailyQuotasTitle": "Daily Quotas",
  "dashboard.proUnlimitedDesc": "Unlimited quotas active on this workspace.",
  "dashboard.defaultMember": "Member",
  "dashboard.statPlan": "Active Plan",
  "dashboard.statRole": "Access Role",
  "dashboard.statRoleHint": "RBAC protected workspace",
  "dashboard.statConsumed": "Quota Consumed Today",
  "dashboard.statScopesHint": "{count} active quota scopes",
  "dashboard.quotaTableTitle": "Daily Quota Policies",
  "dashboard.quotaEmpty": "No quota policies configured",
  "dashboard.colScope": "Scope",
  "dashboard.colUsed": "Used",
  "dashboard.colRemaining": "Remaining",
  "dashboard.unlimited": "Unlimited",

  "admin.title": "Operations Console",
  "admin.badge": "Admin SPA",
  "admin.users": "Users & Plans",
  "admin.usersDesc": "Manage registered users, upgrade Pro plans, and inspect quotas",
  "admin.billing": "Billing & Webhooks",
  "admin.billingDesc": "Audit Stripe / payment provider webhook idempotency logs",
  "admin.queues": "Job Queues",
  "admin.queuesDesc": "Monitor BullMQ async queues and retry failed jobs",
};

export const ERROR_MESSAGE_KEYS: Record<string, MessageKey> = {
  AUTH_INVALID_CREDENTIALS: "error.AUTH_INVALID_CREDENTIALS",
  INVALID_CREDENTIALS: "error.AUTH_INVALID_CREDENTIALS",
  AUTH_EMAIL_EXISTS: "error.AUTH_EMAIL_EXISTS",
  EMAIL_ALREADY_EXISTS: "error.AUTH_EMAIL_EXISTS",
  UNAUTHORIZED: "error.AUTH_UNAUTHORIZED",
  AUTH_UNAUTHORIZED: "error.AUTH_UNAUTHORIZED",
  FORBIDDEN: "error.FORBIDDEN",
  NOT_FOUND: "error.NOT_FOUND",
  USER_NOT_FOUND: "error.NOT_FOUND",
  FEEDBACK_NOT_FOUND: "error.NOT_FOUND",
  QUEUE_NOT_FOUND: "error.QUEUE_NOT_FOUND",
  QUEUE_JOB_NOT_FOUND: "error.QUEUE_JOB_NOT_FOUND",
  QUOTA_EXCEEDED: "error.QUOTA_EXCEEDED",
  LLM_BUDGET_EXCEEDED: "error.LLM_BUDGET_EXCEEDED",
  EMAIL_NOT_CONFIGURED: "error.EMAIL_NOT_CONFIGURED",
  REGISTRATION_DISABLED: "error.REGISTRATION_DISABLED",
  FEEDBACK_DISABLED: "error.FEEDBACK_DISABLED",
  MAINTENANCE_MODE: "error.MAINTENANCE_MODE",
  BILLING_NOT_CONFIGURED: "error.BILLING_NOT_CONFIGURED",
  ALREADY_SUBSCRIBED: "error.ALREADY_SUBSCRIBED",
  BILLING_NO_CUSTOMER: "error.BILLING_NO_CUSTOMER",
  BILLING_CHECKOUT_FAILED: "error.BILLING_CHECKOUT_FAILED",
  DEMO_READONLY: "error.DEMO_READONLY",
  DEMO_MODE_DISABLED: "error.DEMO_MODE_DISABLED",
  RATE_LIMITED: "error.RATE_LIMITED",
  SSRF_BLOCKED: "error.SSRF_BLOCKED",
  VALIDATION_ERROR: "error.VALIDATION_ERROR",
  CANNOT_CHANGE_OWN_ROLE: "error.CANNOT_CHANGE_OWN_ROLE",
  CANNOT_CHANGE_OWN_STATUS: "error.CANNOT_CHANGE_OWN_STATUS",
  LAST_ADMIN_PROTECTED: "error.LAST_ADMIN_PROTECTED",
  ACCOUNT_DISABLED: "error.ACCOUNT_DISABLED",
  ACCOUNT_DELETED: "error.ACCOUNT_DELETED",
  MFA_REQUIRED: "error.MFA_REQUIRED",
  MFA_SETUP_REQUIRED: "error.MFA_SETUP_REQUIRED",
  INVALID_MFA_CODE: "error.INVALID_MFA_CODE",
  MFA_NOT_CONFIGURED: "error.MFA_NOT_CONFIGURED",
  MFA_ALREADY_ENABLED: "error.MFA_ALREADY_ENABLED",
  MFA_NOT_ENABLED: "error.MFA_NOT_ENABLED",
};

const mergedZh = { ...zh, ...adminZh } as Record<MessageKey, string>;
const mergedZhHK = { ...zhHK, ...adminZhHK } as Record<MessageKey, string>;
const mergedEn = { ...en, ...adminEn } as Record<MessageKey, string>;

export const dictionaries: Record<Locale, Record<MessageKey, string>> = {
  zh: mergedZh,
  "zh-HK": mergedZhHK,
  en: mergedEn,
};

export function t(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const dict = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
  const template = dict[key] ?? dictionaries.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `{${token}}`,
  );
}

/** 按 API 错误码解析本地化文案，未知错误码安全回退至通用失败提示 */
export function tError(locale: Locale, code?: string | null): string {
  if (code) {
    const key = `error.${code}`;
    const dict = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
    if (Object.hasOwn(dict, key)) return dict[key as MessageKey];
  }
  return t(locale, "common.requestFailed");
}
