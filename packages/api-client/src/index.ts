import type { ApiError } from "@starter/contract";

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
  getAccessToken?: () => string | null;
  refreshAccessToken?: () => Promise<string | null>;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

export interface SseFrame {
  event: string;
  data: string;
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
 * 跨端复用 HTTP / SSE 客户端（Web / Admin / Expo Mobile 共用）：
 * - 内置单飞（Single-Flight）401 并发自动刷新锁：页面并发 5 个请求同时 401 时仅触发 1 次 refresh。
 */
export function createApiClient(config: ApiClientConfig) {
  const fetchFn = config.fetchImpl ?? fetch;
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

    const url = `${config.baseUrl.replace(/\/$/, "")}${path}`;
    const res = await fetchFn(url, { ...fetchInit, headers });

    if (res.status === 401 && !skipAuthRefresh && config.refreshAccessToken) {
      const nextToken = await refreshSingleFlight();
      if (nextToken) {
        headers.set("Authorization", `Bearer ${nextToken}`);
        const retried = await fetchFn(url, { ...fetchInit, headers });
        if (retried.ok) return (await retried.json()) as T;
      }
      config.onUnauthorized?.();
    }

    if (!res.ok) {
      let errPayload: Partial<ApiError> = {};
      try {
        errPayload = (await res.json()) as Partial<ApiError>;
      } catch {
        // non-json error response
      }
      throw new HttpRequestError(
        res.status,
        errPayload.code ?? `HTTP_${res.status}`,
        errPayload.message ?? res.statusText,
        errPayload.requestId ?? res.headers.get("x-request-id") ?? undefined,
      );
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async function streamSse(
    path: string,
    body: unknown,
    handlers: {
      onFrame: (frame: SseFrame) => void;
      signal?: AbortSignal;
    },
  ): Promise<void> {
    const headers = new Headers({
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    });
    const token = config.getAccessToken?.();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const res = await fetchFn(`${config.baseUrl.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: handlers.signal,
    });
    if (!res.ok || !res.body) {
      throw new HttpRequestError(res.status, `SSE_${res.status}`, res.statusText);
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
    } finally {
      reader.releaseLock();
    }
  }

  return { request, streamSse };
}
