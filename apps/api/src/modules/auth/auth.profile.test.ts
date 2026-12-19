import { describe, expect, it } from "vitest";
import { AppError } from "../../shared/errors.js";
import {
  AVATAR_EXTENSION_BY_MIME,
  buildAvatarUrl,
  decodeAvatarToken,
  detectAvatarMime,
  isAllowedAvatarUrl,
  normalizeNickname,
} from "./auth.profile.js";

describe("auth profile helpers", () => {
  it("trims and bounds nicknames", () => {
    expect(normalizeNickname("  Learner  ")).toBe("Learner");
    expect(() => normalizeNickname("   ")).toThrow(AppError);
    expect(() => normalizeNickname("x".repeat(33))).toThrow(AppError);
  });

  it("allows only configured avatar origins and rejects executable protocols", () => {
    expect(isAllowedAvatarUrl("https://cdn.example.com/a.png", "http://localhost:4000")).toBe(
      false,
    );
    expect(
      isAllowedAvatarUrl("https://cdn.example.com/a.png", "http://localhost:4000", [
        "https://cdn.example.com",
      ]),
    ).toBe(true);
    expect(
      isAllowedAvatarUrl("http://localhost:4000/api/v1/avatars/abc", "http://localhost:4000"),
    ).toBe(true);
    expect(isAllowedAvatarUrl("http://evil.example.com/a.png", "http://localhost:4000")).toBe(
      false,
    );
    expect(isAllowedAvatarUrl("javascript:alert(1)", "http://localhost:4000")).toBe(false);
    expect(isAllowedAvatarUrl("data:image/png;base64,abc", "http://localhost:4000")).toBe(false);
  });

  it("round-trips avatar storage keys and rejects traversal tokens", () => {
    const key = "avatars/usr_1/abc.png";
    const token = buildAvatarUrl("http://localhost:4000", key).split("/").pop() ?? "";
    expect(decodeAvatarToken(token)).toBe(key);
    expect(decodeAvatarToken(Buffer.from("../secret", "utf8").toString("base64url"))).toBeNull();
  });

  it("detects image magic bytes and maps extensions", () => {
    expect(detectAvatarMime(Buffer.from("89504e470d0a1a0a0000", "hex"))).toBe("image/png");
    expect(detectAvatarMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectAvatarMime(Buffer.from("RIFF0000WEBP", "ascii"))).toBe("image/webp");
    expect(detectAvatarMime(Buffer.from("not-an-image", "utf8"))).toBeNull();
    expect(AVATAR_EXTENSION_BY_MIME["image/webp"]).toBe("webp");
  });
});
