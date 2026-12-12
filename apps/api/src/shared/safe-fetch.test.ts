import { describe, expect, it } from "vitest";
import {
  assertSafeUrl,
  type DnsLookupFn,
  isPrivateOrReservedIp,
  safeFetchText,
} from "./safe-fetch.js";

const publicDns: DnsLookupFn = async () => [{ address: "93.184.216.34", family: 4 }];

describe("B2.1 Starter SSRF safe-fetch", () => {
  it("blocks private/loopback/metadata IPs, non-http schemes, and SSRF redirects", async () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);

    await expect(assertSafeUrl("http://127.0.0.1/admin", publicDns)).rejects.toMatchObject({
      statusCode: 400,
      code: "SSRF_BLOCKED_IP",
    });
    await expect(assertSafeUrl("file:///etc/passwd", publicDns)).rejects.toMatchObject({
      statusCode: 400,
      code: "SSRF_BLOCKED_PROTOCOL",
    });

    await expect(
      safeFetchText("https://example.com/start", {
        dnsLookup: publicDns,
        fetchImpl: async () =>
          new Response(null, {
            status: 302,
            headers: { location: "http://169.254.169.254/latest/meta-data/" },
          }),
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "SSRF_BLOCKED_IP",
    });
  });

  it("fetches public URLs within byte limits and rejects oversized bodies", async () => {
    const ok = await safeFetchText("https://example.com/page", {
      dnsLookup: publicDns,
      fetchImpl: async () => new Response("Hello Starter", { status: 200 }),
    });
    expect(ok.text).toBe("Hello Starter");

    await expect(
      safeFetchText("https://example.com/large", {
        dnsLookup: publicDns,
        maxBytes: 8,
        fetchImpl: async () => new Response("1234567890"),
      }),
    ).rejects.toMatchObject({ statusCode: 413, code: "REMOTE_BODY_TOO_LARGE" });
  });
});
