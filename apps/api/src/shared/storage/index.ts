import type { AppEnv } from "../../config/env.js";
import { LocalDiskStorageProvider } from "./local-storage.js";
import { S3CompatibleStorageProvider } from "./s3-storage.js";
import type { StorageProvider } from "./storage.port.js";

export * from "./local-storage.js";
export * from "./s3-storage.js";
export * from "./storage.port.js";

export function createStorageProvider(env: AppEnv): StorageProvider {
  if (env.STORAGE_DRIVER === "s3") {
    return new S3CompatibleStorageProvider({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    });
  }
  return new LocalDiskStorageProvider(env.STORAGE_LOCAL_DIR);
}
