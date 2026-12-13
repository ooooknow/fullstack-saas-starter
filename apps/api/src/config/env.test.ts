import { describe, expect, it } from "vitest";
import { assertProductionSafety, loadEnv, parseTrustProxy } from "./env.js";

describe("Production env safety guard (B4.4)", () => {
  it("rejects default dev JWT secrets and wildcard origins in production", () => {
    expect(() => assertProductionSafety(loadEnv({ NODE_ENV: "production" }))).toThrow(
      /JWT_ACCESS_SECRET/,
    );

    expect(() =>
      assertProductionSafety(
        loadEnv({
          NODE_ENV: "production",
          JWT_ACCESS_SECRET: "a".repeat(40),
          JWT_REFRESH_SECRET: "b".repeat(40),
          WEB_ORIGIN: "https://*.example.com",
          ADMIN_ORIGIN: "https://admin.example.com",
        }),
      ),
    ).toThrow(/WEB_ORIGIN/);
  });

  it("rejects TRUST_PROXY=true in production and numeric hop counts everywhere", () => {
    expect(() => parseTrustProxy("1")).toThrow(/numeric hop counts/);
    expect(parseTrustProxy("10.0.0.0/8, 172.16.0.0/12")).toEqual(["10.0.0.0/8", "172.16.0.0/12"]);

    expect(() =>
      assertProductionSafety(
        loadEnv({
          NODE_ENV: "production",
          JWT_ACCESS_SECRET: "a".repeat(40),
          JWT_REFRESH_SECRET: "b".repeat(40),
          WEB_ORIGIN: "https://app.example.com",
          ADMIN_ORIGIN: "https://admin.example.com",
          TRUST_PROXY: "true",
        }),
      ),
    ).toThrow(/TRUST_PROXY/);
  });

  it("passes with strong secrets, explicit origins, and proxy CIDR", () => {
    expect(() =>
      assertProductionSafety(
        loadEnv({
          NODE_ENV: "production",
          JWT_ACCESS_SECRET: "a".repeat(40),
          JWT_REFRESH_SECRET: "b".repeat(40),
          WEB_ORIGIN: "https://app.example.com",
          ADMIN_ORIGIN: "https://admin.example.com",
          TRUST_PROXY: "10.0.0.0/8",
        }),
      ),
    ).not.toThrow();
  });
});
