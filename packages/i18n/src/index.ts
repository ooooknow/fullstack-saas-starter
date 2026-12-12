export type Locale = "zh" | "en";

export const dictionaries = {
  zh: {
    "app.title": "Full-Stack SaaS Starter",
    "app.tagline": "AI-Native 全栈副业母版（PC / H5 / Admin / App 就绪）",
    "nav.home": "首页",
    "nav.dashboard": "工作台",
    "nav.pricing": "定价",
    "auth.login": "登录",
    "auth.register": "注册",
    "admin.title": "运营管理后台",
    "admin.users": "用户与会员",
    "admin.billing": "订单与支付日志",
    "admin.queues": "异步队列监控",
  },
  en: {
    "app.title": "Full-Stack SaaS Starter",
    "app.tagline": "AI-Native Full-Stack Monorepo (PC / H5 / Admin / App Ready)",
    "nav.home": "Home",
    "nav.dashboard": "Workspace",
    "nav.pricing": "Pricing",
    "auth.login": "Sign In",
    "auth.register": "Get Started",
    "admin.title": "Operations Console",
    "admin.users": "Users & Plans",
    "admin.billing": "Billing & Webhooks",
    "admin.queues": "Job Queues",
  },
} as const;

export type MessageKey = keyof (typeof dictionaries)["zh"];

export function t(locale: Locale, key: MessageKey): string {
  return dictionaries[locale][key] ?? dictionaries.en[key];
}
