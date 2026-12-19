import { describe, expect, it } from "vitest";
import {
  buildGoogleAuthorizationUrl,
  createPkcePair,
  decideGoogleBinding,
  GoogleOAuthService,
  isUniqueViolation,
} from "./google-oauth.service.js";
import { InMemoryOAuthStateStore } from "./oauth-state.store.js";

describe("Google OAuth helpers", () => {
  it("builds an authorization URL with PKCE S256 and state", () => {
    const { challenge } = createPkcePair();
    const url = new URL(
      buildGoogleAuthorizationUrl({
        clientId: "client_123",
        redirectUri: "http://localhost:4000/api/v1/auth/google/callback",
        state: "state_123",
        codeChallenge: challenge,
      }),
    );
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("client_id")).toBe("client_123");
    expect(url.searchParams.get("state")).toBe("state_123");
    expect(url.searchParams.get("code_challenge")).toBe(challenge);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toContain("email");
  });

  it("consumes OAuth state exactly once to block replay", async () => {
    const store = new InMemoryOAuthStateStore();
    const state = await store.create(JSON.stringify({ verifier: "v" }), 600);
    expect(await store.consume(state)).toBe(JSON.stringify({ verifier: "v" }));
    expect(await store.consume(state)).toBeNull();
  });

  it("returns a state that the route can bind to a browser cookie", async () => {
    const store = new InMemoryOAuthStateStore();
    const service = new GoogleOAuthService(
      {} as never,
      {} as never,
      { get: async () => 0, bump: async () => 1 },
      store,
      {
        clientId: "client_123",
        clientSecret: "secret",
        redirectUri: "http://localhost:4000/api/v1/auth/google/callback",
      },
    );
    const { url, state } = await service.createAuthorizationUrl();
    expect(new URL(url).searchParams.get("state")).toBe(state);
    expect(await store.consume(state)).toContain("verifier");
  });

  it("binds only when the email account is unlinked and rejects Google conflicts", () => {
    expect(decideGoogleBinding(null, "google_1")).toBe("bind");
    expect(decideGoogleBinding("google_1", "google_1")).toBe("login");
    expect(decideGoogleBinding("google_1", "google_2")).toBe("conflict");
  });

  it("detects concurrent unique-key conflicts", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(new Error("boom"))).toBe(false);
  });
});
