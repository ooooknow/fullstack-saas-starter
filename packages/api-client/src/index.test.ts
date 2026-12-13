import { describe, expect, it, vi } from "vitest";
import { createApiClient, parseSseBuffer } from "./index.js";

describe("@starter/api-client", () => {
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

  it("does not trigger onUnauthorized when retried request returns 403/429 and throws retried payload", async () => {
    let token = "expired";
    const onUnauthorized = vi.fn();
    const refreshSpy = vi.fn(async () => {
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
      return new Response(
        JSON.stringify({ code: "QUOTA_EXCEEDED", message: "Daily quota reached" }),
        { status: 429 },
      );
    });

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      getAccessToken: () => token,
      refreshAccessToken: refreshSpy,
      onUnauthorized,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(client.request("/api/v1/protected")).rejects.toMatchObject({
      status: 429,
      code: "QUOTA_EXCEEDED",
      message: "Daily quota reached",
    });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("parses JSON error codes from non-OK streamSse responses", async () => {
    const mockFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ code: "RATE_LIMITED", message: "Slow down" }), {
          status: 429,
          headers: { "x-request-id": "req_sse_429" },
        }),
    );

    const client = createApiClient({
      baseUrl: "http://127.0.0.1:4100",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(
      client.streamSse("/api/v1/stream", { prompt: "hi" }, { onFrame: vi.fn() }),
    ).rejects.toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      message: "Slow down",
      requestId: "req_sse_429",
    });
  });
});
