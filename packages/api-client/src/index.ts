import type { ApiError, AuthSessionResponse } from "@app/contract";

export class HttpRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "HttpRequestError";
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  credentials?: RequestCredentials;
  getAccessToken?: () => string | null;
  /** 当前界面语言（zh / zh-HK / en），用于注入 x-lang 让 AI 输出与界面保持一致 */
  getLocale?: () => string | null;
  refreshAccessToken?: () => Promise<string | null>;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

export interface SseFrame {
  event: string;
  data: string;
}

const MFA_ERROR_CODES = new Set(["MFA_REQUIRED", "MFA_SETUP_REQUIRED"]);

/** 识别 MFA 错误：不能走 refresh/onUnauthorized，否则会把“需要二次验证”误判为会话过期 */
async function readMfaError(res: Response): Promise<HttpRequestError | null> {
  try {
    const payload = (await res.clone().json()) as Partial<ApiError>;
    if (payload.code && MFA_ERROR_CODES.has(payload.code)) {
      return new HttpRequestError(
        res.status,
        payload.code,
        payload.message ?? res.statusText,
        payload.requestId ?? res.headers.get("x-request-id") ?? undefined,
      );
    }
  } catch {
    // non-json error response
  }
  return null;
}

/**
 * 跨 chunk 安全的 SSE 帧解析器（解决网络分片截断 data: JSON 帧导致 JSON.parse 崩溃的经典坑）。
 */
export function parseSseBuffer(buffer: string): { frames: SseFrame[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const rest = blocks.pop() ?? "";
  const frames: SseFrame[] = [];

  for (const block of blocks) {
    if (!block.trim() || block.trim().startsWith(":")) continue;
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) {
        event = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length > 0) {
      frames.push({ event, data: dataLines.join("\n") });
    }
  }
  return { frames, rest };
}

/**
 * 跨端复用 HTTP / SSE 客户端（Web / Admin 共用；未来 Mobile 可直接复用）：
 * - 内置单飞（Single-Flight）401 并发自动刷新锁：页面并发多个请求同时 401 时仅触发 1 次 refresh；
 * - 统一兼容 Web HttpOnly Cookie (`credentials: "include"`) 与 Mobile Bearer Token；
 * - 支持 GET / POST 通用 SSE 流式订阅与跨 chunk 帧解析。
 */
export function createApiClient(config: ApiClientConfig) {
  const fetchFn = config.fetchImpl ?? fetch;
  const defaultCredentials = config.credentials ?? "include";
  let refreshPromise: Promise<string | null> | null = null;

  async function refreshSingleFlight(): Promise<string | null> {
    if (!config.refreshAccessToken) return null;
    if (!refreshPromise) {
      refreshPromise = config.refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
    }
    return refreshPromise;
  }

  async function toHttpError(res: Response, fallbackPrefix = "HTTP"): Promise<HttpRequestError> {
    let errPayload: Partial<ApiError> = {};
    try {
      errPayload = (await res.json()) as Partial<ApiError>;
    } catch {
      // non-json error response
    }
    return new HttpRequestError(
      res.status,
      errPayload.code ?? `${fallbackPrefix}_${res.status}`,
      errPayload.message ?? res.statusText,
      errPayload.requestId ?? res.headers.get("x-request-id") ?? undefined,
    );
  }

  async function request<T>(
    path: string,
    init: RequestInit & { skipAuthRefresh?: boolean } = {},
  ): Promise<T> {
    const { skipAuthRefresh = false, ...fetchInit } = init;
    const headers = new Headers(fetchInit.headers);
    if (!headers.has("Content-Type") && fetchInit.body && !(fetchInit.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    const token = config.getAccessToken?.();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const locale = config.getLocale?.();
    if (locale && !headers.has("x-lang")) {
      headers.set("x-lang", locale);
    }

    const url = `${config.baseUrl.replace(/\/$/, "")}${path}`;
    let res = await fetchFn(url, {
      credentials: fetchInit.credentials ?? defaultCredentials,
      ...fetchInit,
      headers,
    });

    if (res.status === 401) {
      const mfaError = await readMfaError(res);
      if (mfaError) throw mfaError;
      if (!skipAuthRefresh && config.refreshAccessToken) {
        const nextToken = await refreshSingleFlight();
        if (nextToken) {
          headers.set("Authorization", `Bearer ${nextToken}`);
          res = await fetchFn(url, {
            credentials: fetchInit.credentials ?? defaultCredentials,
            ...fetchInit,
            headers,
          });
          if (res.status === 401) {
            const retriedMfaError = await readMfaError(res);
            if (retriedMfaError) throw retriedMfaError;
            config.onUnauthorized?.();
          }
        } else {
          config.onUnauthorized?.();
        }
      }
    }

    if (!res.ok) {
      throw await toHttpError(res, "HTTP");
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async function requestText(
    path: string,
    init: RequestInit & { skipAuthRefresh?: boolean } = {},
  ): Promise<{ text: string; contentType: string | null }> {
    const { skipAuthRefresh = false, ...fetchInit } = init;
    const headers = new Headers(fetchInit.headers);
    if (!headers.has("Content-Type") && fetchInit.body && !(fetchInit.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    const token = config.getAccessToken?.();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const locale = config.getLocale?.();
    if (locale && !headers.has("x-lang")) {
      headers.set("x-lang", locale);
    }

    const url = `${config.baseUrl.replace(/\/$/, "")}${path}`;
    let res = await fetchFn(url, {
      credentials: fetchInit.credentials ?? defaultCredentials,
      ...fetchInit,
      headers,
    });

    if (res.status === 401) {
      const mfaError = await readMfaError(res);
      if (mfaError) throw mfaError;
      if (!skipAuthRefresh && config.refreshAccessToken) {
        const nextToken = await refreshSingleFlight();
        if (nextToken) {
          headers.set("Authorization", `Bearer ${nextToken}`);
          res = await fetchFn(url, {
            credentials: fetchInit.credentials ?? defaultCredentials,
            ...fetchInit,
            headers,
          });
          if (res.status === 401) {
            const retriedMfaError = await readMfaError(res);
            if (retriedMfaError) throw retriedMfaError;
            config.onUnauthorized?.();
          }
        } else {
          config.onUnauthorized?.();
        }
      }
    }

    if (!res.ok) throw await toHttpError(res, "HTTP");
    return { text: await res.text(), contentType: res.headers.get("content-type") };
  }

  async function streamSse(
    path: string,
    body: unknown,
    handlers: {
      method?: "GET" | "POST";
      onFrame: (frame: SseFrame) => void;
      signal?: AbortSignal;
    },
  ): Promise<void> {
    const method = handlers.method ?? (body === undefined ? "GET" : "POST");
    const headers = new Headers({
      Accept: "text/event-stream",
    });
    if (method === "POST") {
      headers.set("Content-Type", "application/json");
    }
    const token = config.getAccessToken?.();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const locale = config.getLocale?.();
    if (locale) headers.set("x-lang", locale);

    const url = `${config.baseUrl.replace(/\/$/, "")}${path}`;
    const doFetch = () =>
      fetchFn(url, {
        method,
        credentials: defaultCredentials,
        headers,
        body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
        signal: handlers.signal,
      });

    let res = await doFetch();
    if (res.status === 401 && config.refreshAccessToken) {
      const nextToken = await refreshSingleFlight();
      if (nextToken) {
        headers.set("Authorization", `Bearer ${nextToken}`);
        res = await doFetch();
        if (res.status === 401) {
          config.onUnauthorized?.();
        }
      } else {
        config.onUnauthorized?.();
      }
    }

    if (!res.ok) {
      throw await toHttpError(res, "SSE");
    }
    if (!res.body) {
      throw new HttpRequestError(res.status, "SSE_EMPTY_BODY", "Empty SSE response body");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseBuffer(buffer);
        buffer = parsed.rest;
        for (const frame of parsed.frames) handlers.onFrame(frame);
      }
      if (buffer.trim()) {
        const tail = parseSseBuffer(`${buffer}\n\n`);
        for (const frame of tail.frames) handlers.onFrame(frame);
      }
    } finally {
      reader.releaseLock();
    }
  }

  return { request, requestText, streamSse };
}

export interface BrowserApiClientOptions {
  baseUrl: string;
  /** 当前界面语言，注入 x-lang 并透传给 refresh */
  getLocale?: () => string | null;
}

export interface BrowserApiClient {
  apiClient: ReturnType<typeof createApiClient>;
  setAccessToken: (token: string | null) => void;
  subscribeUnauthorized: (listener: () => void) => () => void;
}

/**
 * 浏览器端（Web / Admin）统一客户端：内存 Access Token + HttpOnly Cookie 刷新 + 401 监听。
 * 业务侧只保留 URL 与错误文案映射，避免两端各自维护一份 Token 生命周期。
 */
export function createBrowserApiClient(options: BrowserApiClientOptions): BrowserApiClient {
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  let accessToken: string | null = null;
  const unauthorizedListeners = new Set<() => void>();

  const apiClient = createApiClient({
    baseUrl,
    credentials: "include",
    getAccessToken: () => accessToken,
    getLocale: options.getLocale,
    refreshAccessToken: async () => {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        const locale = options.getLocale?.();
        if (locale) headers["x-lang"] = locale;
        const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({}),
        });
        if (!res.ok) {
          accessToken = null;
          return null;
        }
        const data = (await res.json()) as AuthSessionResponse;
        accessToken = data.tokens.accessToken;
        return accessToken;
      } catch {
        accessToken = null;
        return null;
      }
    },
    onUnauthorized: () => {
      accessToken = null;
      for (const listener of unauthorizedListeners) listener();
    },
  });

  return {
    apiClient,
    setAccessToken: (token) => {
      accessToken = token;
    },
    subscribeUnauthorized: (listener) => {
      unauthorizedListeners.add(listener);
      return () => {
        unauthorizedListeners.delete(listener);
      };
    },
  };
}
