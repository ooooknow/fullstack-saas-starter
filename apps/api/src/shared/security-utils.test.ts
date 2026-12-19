import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, maskSecretTail } from "./aes-gcm.js";
import { computeHmacSha256Hex, timingSafeEqualHex, verifyWebhookHmac } from "./hmac.js";
import { signSvixPayload, verifySvixSignature } from "./svix.js";

describe("security utilities", () => {
  it("encrypts and decrypts secrets with AES-256-GCM and AAD binding", () => {
    const secret = "super-secret-value";
    const key = "unit-test-encryption-key";
    const aad = "user:u_1:mfa";
    const ciphertext = encryptSecret(secret, key, aad);

    expect(ciphertext.startsWith("v1:")).toBe(true);
    expect(ciphertext).not.toContain(secret);
    expect(decryptSecret(ciphertext, key, aad)).toBe(secret);
    expect(() => decryptSecret(ciphertext, key, "user:u_2:mfa")).toThrow();
    expect(maskSecretTail("abcdef1234")).toBe("***1234");
  });

  it("verifies HMAC signatures with timestamp tolerance", () => {
    const secret = "webhook-secret";
    const rawBody = JSON.stringify({ ok: true });
    const timestamp = "1700000000";
    const signature = computeHmacSha256Hex(secret, `${timestamp}.${rawBody}`);

    expect(timingSafeEqualHex(signature, `sha256=${signature}`)).toBe(true);
    expect(
      verifyWebhookHmac({
        secret,
        timestamp,
        rawBody,
        signature,
        toleranceSeconds: 300,
        nowSeconds: Number(timestamp),
      }),
    ).toBe(true);
    expect(
      verifyWebhookHmac({
        secret,
        timestamp,
        rawBody,
        signature,
        toleranceSeconds: 300,
        nowSeconds: Number(timestamp) + 301,
      }),
    ).toBe(false);
  });

  it("verifies Svix webhook signatures", () => {
    const secret = `whsec_${Buffer.from("svix-secret").toString("base64")}`;
    const id = "msg_1";
    const timestamp = "1700000000";
    const rawBody = JSON.stringify({ event: "email.delivered" });
    const signature = signSvixPayload({ secret, id, timestamp, rawBody });

    expect(
      verifySvixSignature({
        secret,
        id,
        timestamp,
        signatureHeader: signature,
        rawBody,
        toleranceSeconds: 300,
        nowSeconds: Number(timestamp),
      }),
    ).toBe(true);
    expect(
      verifySvixSignature({
        secret,
        id,
        timestamp,
        signatureHeader: signature,
        rawBody: `${rawBody} `,
        toleranceSeconds: 300,
        nowSeconds: Number(timestamp),
      }),
    ).toBe(false);
  });
});
