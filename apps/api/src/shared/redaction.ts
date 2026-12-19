const DEFAULT_SENSITIVE_KEY =
  /secret|token|password|authorization|cookie|card|signature|email|recovery/i;

export interface RedactOptions {
  sensitiveKey?: RegExp;
  maxDepth?: number;
  maxStringLength?: number;
}

function walk(
  value: unknown,
  depth: number,
  sensitiveKey: RegExp,
  maxDepth: number,
  maxStringLength: number,
): unknown {
  if (typeof value === "string") {
    return value.length > maxStringLength ? `${value.slice(0, maxStringLength)}…` : value;
  }
  if (Array.isArray(value)) {
    if (depth >= maxDepth) return "[truncated]";
    return value.map((item) => walk(item, depth + 1, sensitiveKey, maxDepth, maxStringLength));
  }
  if (value && typeof value === "object") {
    if (depth >= maxDepth) return "[truncated]";
    const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) =>
      sensitiveKey.test(key)
        ? ([key, "***"] as const)
        : ([key, walk(item, depth + 1, sensitiveKey, maxDepth, maxStringLength)] as const),
    );
    return Object.fromEntries(entries);
  }
  return value;
}

/** 递归脱敏：命中敏感 key 的值替换为 ***，并限制深度与字符串长度，防止审计/支付载荷泄露。 */
export function redactSensitive(value: unknown, options: RedactOptions = {}): unknown {
  return walk(
    value,
    0,
    options.sensitiveKey ?? DEFAULT_SENSITIVE_KEY,
    options.maxDepth ?? 6,
    options.maxStringLength ?? 4000,
  );
}

export function redactSensitiveRecord(
  value: unknown,
  options: RedactOptions = {},
): Record<string, unknown> {
  const redacted = redactSensitive(value, options);
  return redacted && typeof redacted === "object" && !Array.isArray(redacted)
    ? (redacted as Record<string, unknown>)
    : {};
}
