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
  credentials?: RequestCredentials;
  getAccessToken?: () => string | null;
  refreshAccessToken?: () => Promise<string | null>;
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

export interface SseFrame {
  event: string;
  data: string;
}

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
    const res = await fetchFn(url, {
      credentials: fetchInit.credentials ?? defaultCredentials,
      ...fetchInit,
      headers,
    });

    let response = res;
    if (response.status === 401 && !skipAuthRefresh && config.refreshAccessToken) {
      const nextToken = await refreshSingleFlight();
      if (nextToken) {
        headers.set("Authorization", `Bearer ${nextToken}`);
        response = await fetchFn(url, {
          credentials: fetchInit.credentials ?? defaultCredentials,
          ...fetchInit,
          headers,
        });
        if (response.ok) {
          if (response.status === 204) return undefined as T;
          return (await response.json()) as T;
        }
        // 仅当刷新后重试仍然 401 才触发未登录回调；403/429 等业务错误绝不误踢登出
        if (response.status === 401) {
          config.onUnauthorized?.();
        }
      } else {
        config.onUnauthorized?.();
      }
    }

    if (!response.ok) {
      let errPayload: Partial<ApiError> = {};
      try {
        errPayload = (await response.json()) as Partial<ApiError>;
      } catch {
        // non-json error response
      }
      throw new HttpRequestError(
        response.status,
        errPayload.code ?? `HTTP_${response.status}`,
        errPayload.message ?? response.statusText,
        errPayload.requestId ?? response.headers.get("x-request-id") ?? undefined,
      );
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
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
      } else {
        config.onUnauthorized?.();
      }
    }

    if (!res.ok || !res.body) {
      let errPayload: Partial<ApiError> = {};
      try {
        errPayload = (await res.json()) as Partial<ApiError>;
      } catch {
        // non-json error response
      }
      throw new HttpRequestError(
        res.status,
        errPayload.code ?? `SSE_${res.status}`,
        errPayload.message ?? res.statusText,
        errPayload.requestId ?? res.headers.get("x-request-id") ?? undefined,
      );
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

  return { request, streamSse };
}
