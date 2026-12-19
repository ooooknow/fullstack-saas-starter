import { createBrowserApiClient, HttpRequestError } from "@app/api-client";
import { ERROR_MESSAGE_KEYS, type Locale, type MessageKey } from "@app/i18n";

/**
 * 运营后台 API 客户端（与 Web 端同构复用 @app/api-client）：
 * - 默认直连本地 API `http://localhost:4100`，同站 HttpOnly Cookie 自动携带；
 * - Access Token 仅驻留内存，页面刷新后由 Cookie + 单飞刷新续期；
 * - 401 统一清理内存 Token 并通知 AuthProvider 回到登录页。
 */
const viteEnv = (import.meta as ImportMeta & { readonly env?: Record<string, string | undefined> })
  .env;

export let API_BASE_URL = (viteEnv?.VITE_API_URL?.trim() || "http://localhost:4100").replace(
  /\/$/,
  "",
);

let currentLocale: string | null = null;

/** 由 I18nProvider 同步当前界面语言，供 apiClient / SSE 注入 x-lang */
export function setApiLocale(locale: string | null) {
  currentLocale = locale;
}

function createClient() {
  return createBrowserApiClient({
    baseUrl: API_BASE_URL,
    getLocale: () => currentLocale,
  });
}

let browserClient = createClient();

export function configureAdminApi(options: { baseUrl?: string } = {}): void {
  if (options.baseUrl?.trim()) {
    API_BASE_URL = options.baseUrl.trim().replace(/\/$/, "");
  }
  browserClient = createClient();
}

export const apiClient = {
  request: <T>(path: string, init?: RequestInit & { skipAuthRefresh?: boolean }) =>
    browserClient.apiClient.request<T>(path, init),
  requestText: (path: string, init?: RequestInit & { skipAuthRefresh?: boolean }) =>
    browserClient.apiClient.requestText(path, init),
};

export function setAccessToken(token: string | null): void {
  browserClient.setAccessToken(token);
}

export function subscribeUnauthorized(listener: () => void): () => void {
  return browserClient.subscribeUnauthorized(listener);
}

export function getErrorMessage(
  error: unknown,
  fallback: string,
  translate?: (key: MessageKey) => string,
): string {
  if (error instanceof HttpRequestError) {
    const mappedKey = ERROR_MESSAGE_KEYS[error.code];
    if (mappedKey && translate) return translate(mappedKey);
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** 统一时间展示：非法时间串原样返回，避免后台因脏数据崩溃 */
export function formatDateTime(value: string, locale: Locale): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const intlLocale = locale === "en" ? "en-US" : locale === "zh-HK" ? "zh-HK" : "zh-CN";
  return new Intl.DateTimeFormat(intlLocale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

const SENSITIVE_KEY_PATTERN = /secret|token|card|password|signature|email/i;

/**
 * 支付日志脱敏：命中敏感关键字的字段值统一替换为掩码，避免审计页面泄露客户隐私。
 */
export function redactPayload(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redactPayload(item));
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) => {
      if (SENSITIVE_KEY_PATTERN.test(key)) return [key, "***"] as const;
      return [key, redactPayload(item)] as const;
    });
    return Object.fromEntries(entries);
  }
  return value;
}
