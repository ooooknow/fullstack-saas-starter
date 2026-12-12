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
});
