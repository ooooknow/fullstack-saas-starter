import { createBrowserApiClient, HttpRequestError } from "@app/api-client";
import { ERROR_MESSAGE_KEYS, type MessageKey } from "@app/i18n";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:4100";

let currentLocale: string | null = null;

export function setApiLocale(locale: string | null) {
  currentLocale = locale;
}

const browserClient = createBrowserApiClient({
  baseUrl: API_BASE_URL,
  getLocale: () => currentLocale,
});

export const apiClient = browserClient.apiClient;
export const setAccessToken = browserClient.setAccessToken;
export const subscribeUnauthorized = browserClient.subscribeUnauthorized;

export function getErrorMessage(
  error: unknown,
  fallback = "Request failed",
  translate?: (key: MessageKey) => string,
): string {
  if (error instanceof HttpRequestError) {
    const mappedKey = ERROR_MESSAGE_KEYS[error.code];
    if (mappedKey && translate) return translate(mappedKey);
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
