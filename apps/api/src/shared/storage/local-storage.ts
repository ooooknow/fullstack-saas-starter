import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AppError } from "../errors.js";
import type { PutObjectInput, PutObjectResult, StorageProvider } from "./storage.port.js";

export class LocalDiskStorageProvider implements StorageProvider {
  readonly driverName = "local" as const;
  private readonly resolvedRoot: string;

  constructor(rootDir: string) {
    this.resolvedRoot = path.resolve(rootDir);
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = key.replace(/^\/+/, "");
    const target = path.resolve(this.resolvedRoot, normalizedKey);
    if (target !== this.resolvedRoot && !target.startsWith(`${this.resolvedRoot}${path.sep}`)) {
      throw new AppError(400, "INVALID_STORAGE_KEY", "Storage key escapes root directory");
    }
    return target;
  }

  async putObject(input: PutObjectInput): Promise<PutObjectResult> {
    const target = this.resolveSafePath(input.key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, input.body);
    return { key: input.key, sizeBytes: input.body.byteLength };
  }

  async getObject(key: string): Promise<Buffer> {
    const target = this.resolveSafePath(key);
    try {
      return await readFile(target);
    } catch {
      throw new AppError(404, "STORAGE_OBJECT_NOT_FOUND", "Stored file not found");
    }
  }

  async deleteObject(key: string): Promise<void> {
    const target = this.resolveSafePath(key);
    await rm(target, { force: true });
  }
}
