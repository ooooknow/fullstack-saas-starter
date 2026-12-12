import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "./errors.js";

export const DEFAULT_SAFE_FETCH_MAX_BYTES = 5 * 1024 * 1024; // 5MB
export const DEFAULT_SAFE_FETCH_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_REDIRECTS = 3;

export type DnsLookupFn = (
  hostname: string,
  options: { all: true },
) => Promise<Array<{ address: string; family: number }>>;

export interface SafeFetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
  dnsLookup?: DnsLookupFn;
}

export interface SafeFetchTextResult {
  url: string;
  status: number;
  contentType: string;
  text: string;
  bytesRead: number;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0) return true; // 192.0.0.0/16 IETF / TEST-NET
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

/**
 * 判断 IPv4 / IPv6（含 IPv4-mapped IPv6）是否属于内网、回环、链路本地或保留网段。
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  const version = isIP(ip);
  if (version === 4) {
    return isPrivateIpv4(ip);
  }
  if (version === 6) {
    if (ip === "::" || ip === "::1") return true;
    // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
    if (ip.startsWith("::ffff:")) {
      const mapped = ip.slice(7);
      if (isIP(mapped) === 4) {
        return isPrivateIpv4(mapped);
      }
      // Hex form e.g. ::ffff:7f00:1 -> treat conservatively if parses to private
      const hexParts = mapped.split(":");
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0] ?? "", 16);
        const lo = Number.parseInt(hexParts[1] ?? "", 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isPrivateIpv4(ipv4);
        }
      }
      return true;
    }
    const firstHextet = ip.split(":")[0] ?? "";
    const firstVal = Number.parseInt(firstHextet, 16);
    if (Number.isNaN(firstVal)) return true;
    // fc00::/7 (Unique Local), fe80::/10 (Link-Local), ff00::/8 (Multicast)
    if ((firstVal & 0xfe00) === 0xfc00) return true;
    if ((firstVal & 0xffc0) === 0xfe80) return true;
    if ((firstVal & 0xff00) === 0xff00) return true;
    return false;
  }
  return true;
}

/**
 * SSRF 防护核心校验：拦截非 http/https、内网域名、私网/回环/元数据 IP。
 */
export async function assertSafeUrl(rawUrl: string, dnsLookup: DnsLookupFn = lookup): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, "INVALID_URL", "Invalid URL format");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(
      400,
      "SSRF_BLOCKED_PROTOCOL",
      `Disallowed URL protocol: ${parsed.protocol}. Only http/https are permitted.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new AppError(400, "SSRF_BLOCKED_CREDENTIALS", "URL credentials are not allowed");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new AppError(400, "SSRF_BLOCKED_HOST", `Access to internal host is blocked: ${hostname}`);
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError(400, "SSRF_BLOCKED_IP", `Access to private/reserved IP is blocked`);
    }
    return parsed;
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await dnsLookup(hostname, { all: true });
  } catch {
    throw new AppError(400, "DNS_RESOLUTION_FAILED", `Unable to resolve hostname: ${hostname}`);
  }

  if (resolved.length === 0) {
    throw new AppError(400, "DNS_RESOLUTION_FAILED", `No DNS records found for: ${hostname}`);
  }

  for (const record of resolved) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new AppError(
        400,
        "SSRF_BLOCKED_IP",
        `Hostname resolved to a blocked private/reserved IP`,
      );
    }
  }

  return parsed;
}

/**
 * 防 SSRF + 逐跳重验重定向 + 有界流式读取响应体的安全文本抓取器。
 */
export async function safeFetchText(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchTextResult> {
  const maxBytes = options.maxBytes ?? DEFAULT_SAFE_FETCH_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_SAFE_FETCH_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const fetchFn = options.fetchImpl ?? fetch;
  const dnsLookup = options.dnsLookup ?? lookup;

  let currentUrl = (await assertSafeUrl(rawUrl, dnsLookup)).toString();

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const response = await fetchFn(currentUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        "user-agent": "StarterBot/1.0 (+https://starter.local)",
        accept: "text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.8",
        ...options.headers,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new AppError(502, "INVALID_REDIRECT", "Redirect response missing Location header");
      }
      if (hop === maxRedirects) {
        throw new AppError(400, "TOO_MANY_REDIRECTS", "Exceeded maximum redirect hops");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await assertSafeUrl(nextUrl, dnsLookup)).toString();
      continue;
    }

    if (!response.ok) {
      throw new AppError(
        502,
        "UPSTREAM_FETCH_FAILED",
        `Failed to fetch remote resource (HTTP ${response.status})`,
      );
    }

    const declaredLength = Number.parseInt(response.headers.get("content-length") ?? "", 10);
    if (!Number.isNaN(declaredLength) && declaredLength > maxBytes) {
      throw new AppError(
        413,
        "REMOTE_BODY_TOO_LARGE",
        `Remote content exceeds maximum limit (${Math.round(maxBytes / (1024 * 1024))}MB)`,
      );
    }

    if (!response.body) {
      return {
        url: currentUrl,
        status: response.status,
        contentType: response.headers.get("content-type") ?? "",
        text: "",
        bytesRead: 0,
      };
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytesRead = 0;

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytesRead += value.byteLength;
        if (bytesRead > maxBytes) {
          await reader.cancel();
          throw new AppError(
            413,
            "REMOTE_BODY_TOO_LARGE",
            `Remote content exceeds maximum limit (${Math.round(maxBytes / (1024 * 1024))}MB)`,
          );
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const merged = Buffer.concat(chunks);
    return {
      url: currentUrl,
      status: response.status,
      contentType: response.headers.get("content-type") ?? "",
      text: merged.toString("utf8"),
      bytesRead,
    };
  }

  throw new AppError(400, "TOO_MANY_REDIRECTS", "Exceeded maximum redirect hops");
}
