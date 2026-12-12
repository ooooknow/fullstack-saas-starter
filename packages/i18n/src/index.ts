export type Locale = "zh" | "en";
export type MessageParams = Record<string, string | number>;

export const DEFAULT_LOCALE: Locale = "zh";
export const SUPPORTED_LOCALES = ["zh", "en"] as const;

export function isLocale(value: unknown): value is Locale {
  return value === "zh" || value === "en";
}

export const zh = {
  "app.title": "Full-Stack SaaS Starter",
  "app.brand": "SaaS Starter",
  "app.tagline": "AI-Native 全栈副业母版（PC / H5 / Admin / App 就绪）",
  "app.subtitle":
    "Next.js 16 App Router 响应式一体（PC 桌面工作台 + H5 移动适配），与 Fastify 5 + Drizzle 后端及 Vite 8 独立运营后台 100% 共享 Zod 4 契约。",
  "app.footer":
    "Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 16 · Tailwind 4 · Biome 2",
  "home.enterDashboard": "进入控制台",
  "home.demoLogin": "登录体验",
  "home.stackTitle": "商业全栈底座已就绪（B1 + B2 + B3.2）",
  "home.stackItem1": "@starter/contract — Zod 4 契约与错误码真源",
  "home.stackItem2": "@starter/api-client — 单飞 401 刷新锁 + GET/POST SSE 帧解析",
  "home.stackItem3": "@starter/ui — 统一设计令牌 + 可折叠侧边栏 + 商业组件套件",
  "home.stackItem4": "Auth + Lua 配额 + Storage Port + AI SDK v7 + SSRF 安全抓取 + BullMQ/SSE",

  "nav.home": "首页",
  "nav.dashboard": "工作台",
  "nav.pricing": "定价",
  "common.backHome": "← 返回首页",
  "common.returnHome": "返回产品首页",
  "common.refresh": "刷新",
  "common.retry": "重试",
  "common.loadFailed": "加载失败",
  "common.requestFailed": "请求失败，请稍后重试",
  "common.switchLanguage": "切换语言",
  "common.collapseSidebar": "收起侧边栏",
  "common.expandSidebar": "展开侧边栏",
  "common.openMenu": "打开导航菜单",
  "common.closeMenu": "关闭导航",
  "common.closeBackdrop": "关闭侧边栏",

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
  "dashboard.proPlanTitle": "PRO 专业版",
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
  "admin.users": "用户与会员",
  "admin.usersDesc": "管理注册用户、人工升级 Pro 套餐与配额查询",
  "admin.billing": "订单与支付日志",
  "admin.billingDesc": "审查 Stripe / 微信支付 Webhook 幂等日志",
  "admin.queues": "异步队列监控",
  "admin.queuesDesc": "监控 BullMQ 异步任务队列与失败任务重试",
} as const;

export type MessageKey = keyof typeof zh;

export const en: Record<MessageKey, string> = {
  "app.title": "Full-Stack SaaS Starter",
  "app.brand": "SaaS Starter",
  "app.tagline": "AI-Native Full-Stack Monorepo (PC / H5 / Admin / App Ready)",
  "app.subtitle":
    "Responsive Next.js 16 App Router (PC + H5) sharing 100% Zod 4 contracts with a Fastify 5 + Drizzle backend and standalone Vite 8 Admin SPA.",
  "app.footer":
    "Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 16 · Tailwind 4 · Biome 2",
  "home.enterDashboard": "Open Workspace",
  "home.demoLogin": "Sign in Demo",
  "home.stackTitle": "Commercial SaaS Baseline Ready (B1 + B2 + B3.2)",
  "home.stackItem1": "@starter/contract — Single source of truth for Zod 4 schemas & error codes",
  "home.stackItem2": "@starter/api-client — Single-flight 401 refresh lock & GET/POST SSE parser",
  "home.stackItem3": "@starter/ui — Unified design tokens, collapsible sidebar & UI primitives",
  "home.stackItem4": "Auth + Lua quotas + Storage Port + AI SDK v7 + SSRF guard + BullMQ/SSE",

  "nav.home": "Home",
  "nav.dashboard": "Workspace",
  "nav.pricing": "Pricing",
  "common.backHome": "← Back home",
  "common.returnHome": "Back to home",
  "common.refresh": "Refresh",
  "common.retry": "Retry",
  "common.loadFailed": "Failed to load",
  "common.requestFailed": "Request failed. Please try again later.",
  "common.switchLanguage": "Switch language",
  "common.collapseSidebar": "Collapse sidebar",
  "common.expandSidebar": "Expand sidebar",
  "common.openMenu": "Open navigation menu",
  "common.closeMenu": "Close navigation",
  "common.closeBackdrop": "Close sidebar backdrop",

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
  "dashboard.proPlanTitle": "PRO Plan",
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
  "admin.users": "Users & Plans",
  "admin.usersDesc": "Manage registered users, upgrade Pro plans, and inspect quotas",
  "admin.billing": "Billing & Webhooks",
  "admin.billingDesc": "Audit Stripe / payment provider webhook idempotency logs",
  "admin.queues": "Job Queues",
  "admin.queuesDesc": "Monitor BullMQ async queues and retry failed jobs",
};

export const dictionaries = { zh, en } as const;

export function t(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const template = locale === "en" ? en[key] : zh[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `{${token}}`,
  );
}
