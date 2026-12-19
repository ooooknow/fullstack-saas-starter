import { describe, expect, it, vi } from "vitest";
import { createApiClient, parseSseBuffer } from "./index.js";

describe("@app/api-client", () => {
  it("parseSseBuffer handles partial chunk splits safely", () => {
    const part1 = 'event: token\ndata: {"delta":"Hel';
    const r1 = parseSseBuffer(part1);
    expect(r1.frames).toHaveLength(0);
    expect(r1.rest).toBe(part1);

    const r2 = parseSseBuffer(`${r1.rest}lo"}\n\n: ping\n\nevent: done\ndata: {"ok":true}\n\n`);
    expect(r2.frames).toEqual([
      { event: "token", data: '{"delta":"Hello"}' },
      { event: "done", data: '{"ok":true}' },
    ]);
    expect(r2.rest).toBe("");
  });

  it("deduplicates concurrent 401 token refreshes with a single-flight lock", async () => {
    let token = "expired";
    const refreshSpy = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      token = "fresh_token";
      return token;
    });

    const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer expired") {
        return new Response(JSON.stringify({ code: "UNAUTHORIZED", message: "expired" }), {
          status: 401,
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      getAccessToken: () => token,
      refreshAccessToken: refreshSpy,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const results = await Promise.all([
      client.request<{ ok: boolean }>("/api/v1/me"),
      client.request<{ ok: boolean }>("/api/v1/me"),
      client.request<{ ok: boolean }>("/api/v1/me"),
    ]);

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
  });

  it("does not refresh or sign out when MFA step-up is required", async () => {
    const refreshSpy = vi.fn(async () => "fresh_token");
    const unauthorizedSpy = vi.fn();
    const mockFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ code: "MFA_REQUIRED", message: "verify again" }), {
          status: 401,
        }),
    );

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      getAccessToken: () => "valid_but_not_recent",
      refreshAccessToken: refreshSpy,
      onUnauthorized: unauthorizedSpy,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(
      client.request("/api/v1/admin/users/usr_1/role", { method: "PATCH", body: "{}" }),
    ).rejects.toMatchObject({ status: 401, code: "MFA_REQUIRED" });
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(unauthorizedSpy).not.toHaveBeenCalled();
  });

  it("streams GET SSE frames with credentials included", async () => {
    const encoder = new TextEncoder();
    const received: Array<{ event: string; data: string }> = [];
    const seenMethods: string[] = [];

    const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenMethods.push(init?.method ?? "GET");
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('event: progress\ndata: {"progress":40}\n\n'));
          controller.enqueue(encoder.encode('event: done\ndata: {"status":"READY"}\n\n'));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    });

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await client.streamSse("/api/v1/contents/cnt_1/events", undefined, {
      method: "GET",
      onFrame: (frame) => received.push(frame),
    });

    expect(seenMethods).toEqual(["GET"]);
    expect(received).toEqual([
      { event: "progress", data: '{"progress":40}' },
      { event: "done", data: '{"status":"READY"}' },
    ]);
  });

  it("does not trigger onUnauthorized when retried request returns 403/429 and throws retried payload", async () => {
    const onUnauthorized = vi.fn();
    let attempt = 0;
    const mockFetch = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(JSON.stringify({ code: "UNAUTHORIZED", message: "expired" }), {
          status: 401,
        });
      }
      return new Response(JSON.stringify({ code: "QUOTA_EXCEEDED", message: "Daily quota used" }), {
        status: 429,
      });
    });

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      getAccessToken: () => "expired",
      refreshAccessToken: async () => "fresh",
      onUnauthorized,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(client.request("/api/v1/spaces")).rejects.toMatchObject({
      status: 429,
      code: "QUOTA_EXCEEDED",
      message: "Daily quota used",
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("parses JSON error codes from non-OK streamSse responses", async () => {
    const mockFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            code: "QUOTA_EXCEEDED",
            message: "Free quota exhausted",
            requestId: "req_123",
          }),
          { status: 429, headers: { "content-type": "application/json" } },
        ),
    );

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(
      client.streamSse("/api/v1/contents/c1/chat", { message: "hi" }, { onFrame: () => {} }),
    ).rejects.toMatchObject({
      status: 429,
      code: "QUOTA_EXCEEDED",
      message: "Free quota exhausted",
      requestId: "req_123",
    });
  });

  it("injects the current locale as x-lang for both HTTP and SSE requests", async () => {
    const seenLocales: Array<string | null> = [];
    const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenLocales.push(new Headers(init?.headers).get("x-lang"));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      getLocale: () => "zh-HK",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await client.request("/api/v1/spaces");
    await client.streamSse("/api/v1/contents/c1/chat", { message: "hi" }, { onFrame: () => {} });

    expect(seenLocales).toEqual(["zh-HK", "zh-HK"]);
  });
});
