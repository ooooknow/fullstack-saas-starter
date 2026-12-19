import { createApiClient, HttpRequestError } from "@app/api-client";
import type { AuthSessionResponse } from "@app/contract";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:4100";

let inMemoryAccessToken: string | null = null;
const unauthorizedListeners = new Set<() => void>();

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function subscribeUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export const apiClient = createApiClient({
  baseUrl: API_BASE_URL,
  credentials: "include",
  getAccessToken: () => inMemoryAccessToken,
  refreshAccessToken: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const session = (await res.json()) as AuthSessionResponse;
      inMemoryAccessToken = session.tokens.accessToken;
      return inMemoryAccessToken;
    } catch {
      inMemoryAccessToken = null;
      return null;
    }
  },
  onUnauthorized: () => {
    inMemoryAccessToken = null;
    for (const listener of unauthorizedListeners) listener();
  },
});

export function getErrorMessage(error: unknown, fallback = "Request failed"): string {
  if (error instanceof HttpRequestError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
