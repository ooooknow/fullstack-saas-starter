export interface ClientErrorReport {
  message: string;
  stack?: string;
  source: string;
  view?: string;
  requestId?: string;
}

/** 客户端错误上报占位：默认 console，接入 Sentry/自建端点时替换实现。 */
export function reportClientError(report: ClientErrorReport): void {
  if (typeof window === "undefined") return;
  console.error("[admin:client-error]", report);
}
