import type { FastifyRequest } from "fastify";

export type SupportedLocale = "zh" | "zh-HK" | "en";

const PROMPT_LANGUAGE_MAP: Record<SupportedLocale, string> = {
  zh: "Simplified Chinese",
  "zh-HK": "Traditional Chinese",
  en: "English",
};

/**
 * Resolve client locale preference from `x-lang` or `Accept-Language` header.
 */
export function resolveRequestLocale(request: Pick<FastifyRequest, "headers">): {
  locale: SupportedLocale;
  promptLanguage: string;
} {
  const explicit = request.headers["x-lang"];
  const raw =
    (typeof explicit === "string" ? explicit : undefined) ??
    (typeof request.headers["accept-language"] === "string"
      ? request.headers["accept-language"].split(",")[0]
      : undefined);

  const normalized = normalizeRequestLocale(raw);
  return {
    locale: normalized,
    promptLanguage: PROMPT_LANGUAGE_MAP[normalized],
  };
}

export function normalizeRequestLocale(raw?: string): SupportedLocale {
  if (!raw) return "en";
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith("zh-hk") || lower.startsWith("zh-tw") || lower.startsWith("zh-hant")) {
    return "zh-HK";
  }
  if (lower.startsWith("zh")) return "zh";
  return "en";
}
