import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadEnv } from "../../config/env.js";
import {
  createStorageProvider,
  LocalDiskStorageProvider,
  MAX_UPLOAD_SIZE_BYTES,
  S3CompatibleStorageProvider,
  validateAndBuildUploadKey,
} from "./index.js";

describe("B1.3 Starter StorageProvider Port & Adapters", () => {
  it("validates upload size and MIME whitelist", () => {
    const key = validateAndBuildUploadKey({
      userId: "usr_1",
      filename: "avatar.png",
      mimeType: "image/png",
      sizeBytes: 2048,
    });
    expect(key).toMatch(/^uploads\/usr_1\/[A-Za-z0-9_-]+\.png$/);

    expect(() =>
      validateAndBuildUploadKey({
        userId: "usr_1",
        filename: "huge.pdf",
        mimeType: "application/pdf",
        sizeBytes: MAX_UPLOAD_SIZE_BYTES + 1,
      }),
    ).toThrowError(/exceeds maximum/);

    expect(() =>
      validateAndBuildUploadKey({
        userId: "usr_1",
        filename: "script.exe",
        mimeType: "application/x-msdownload",
        sizeBytes: 100,
      }),
    ).toThrowError(/Unsupported file type/);
  });

  it("supports LocalDiskStorageProvider with traversal protection and S3CompatibleStorageProvider env switching", async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "starter-storage-test-"));
    try {
      const local = new LocalDiskStorageProvider(tmpDir);
      await local.putObject({
        key: "uploads/u1/hello.txt",
        body: Buffer.from("starter-local"),
        contentType: "text/plain",
      });
      expect((await local.getObject("uploads/u1/hello.txt")).toString("utf8")).toBe(
        "starter-local",
      );
      await expect(local.getObject("../escape.txt")).rejects.toMatchObject({ statusCode: 400 });
      await local.deleteObject("uploads/u1/hello.txt");
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }

    const s3 = new S3CompatibleStorageProvider({
      endpoint: "https://r2.example.com",
      region: "auto",
      bucket: "starter-bucket",
      accessKeyId: "AKIA_STARTER",
      secretAccessKey: "SECRET_STARTER",
      fetchImpl: async (_url, init) =>
        init?.method === "GET" ? new Response("s3-ok", { status: 200 }) : new Response(null),
    });
    await s3.putObject({
      key: "uploads/u1/file.txt",
      body: Buffer.from("s3-ok"),
      contentType: "text/plain",
    });
    expect((await s3.getObject("uploads/u1/file.txt")).toString("utf8")).toBe("s3-ok");
    await s3.deleteObject("uploads/u1/file.txt");

    expect(createStorageProvider(loadEnv({ STORAGE_DRIVER: "local" })).driverName).toBe("local");
    expect(
      createStorageProvider(
        loadEnv({
          STORAGE_DRIVER: "s3",
          S3_ENDPOINT: "https://r2.example.com",
          S3_BUCKET: "starter-bucket",
          S3_ACCESS_KEY_ID: "AKIA_STARTER",
          S3_SECRET_ACCESS_KEY: "SECRET_STARTER",
        }),
      ).driverName,
    ).toBe("s3");
  });
});
