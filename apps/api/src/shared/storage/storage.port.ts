import path from "node:path";
import { nanoid } from "nanoid";
import { AppError } from "../errors.js";

export const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024; // 20MB

export const DEFAULT_ALLOWED_UPLOAD_MIMES = new Set<string>([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/webm",
]);

export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface PutObjectResult {
  key: string;
  sizeBytes: number;
}

export interface StorageProvider {
  readonly driverName: "local" | "s3" | "memory";
  putObject(input: PutObjectInput): Promise<PutObjectResult>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
}

export function validateAndBuildUploadKey(params: {
  userId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  maxSizeBytes?: number;
  allowedMimes?: ReadonlySet<string>;
  keyPrefix?: string;
}): string {
  const maxBytes = params.maxSizeBytes ?? MAX_UPLOAD_SIZE_BYTES;
  const allowedMimes = params.allowedMimes ?? DEFAULT_ALLOWED_UPLOAD_MIMES;

  if (params.sizeBytes <= 0) {
    throw new AppError(400, "EMPTY_FILE", "Uploaded file must not be empty");
  }
  if (params.sizeBytes > maxBytes) {
    throw new AppError(
      413,
      "FILE_TOO_LARGE",
      `File size exceeds maximum allowed limit (${Math.round(maxBytes / (1024 * 1024))}MB)`,
    );
  }

  const normalizedMime = params.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!allowedMimes.has(normalizedMime)) {
    throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", `Unsupported file type: ${normalizedMime}`);
  }

  const rawExt = path
    .extname(params.filename)
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, "");
  const safeExt = rawExt.length > 0 && rawExt.length <= 10 ? rawExt : ".bin";
  const safeUserId = params.userId.replace(/[^a-zA-Z0-9_-]/g, "");

  const prefix = (params.keyPrefix ?? "uploads").replace(/[^a-zA-Z0-9_-]/g, "") || "uploads";
  return `${prefix}/${safeUserId}/${nanoid(20)}${safeExt}`;
}

export class InMemoryStorageProvider implements StorageProvider {
  readonly driverName = "memory" as const;
  private readonly objects = new Map<string, Buffer>();

  async putObject(input: PutObjectInput): Promise<PutObjectResult> {
    this.objects.set(input.key, Buffer.from(input.body));
    return { key: input.key, sizeBytes: input.body.byteLength };
  }

  async getObject(key: string): Promise<Buffer> {
    const buf = this.objects.get(key);
    if (!buf) {
      throw new AppError(404, "STORAGE_OBJECT_NOT_FOUND", `Object not found: ${key}`);
    }
    return Buffer.from(buf);
  }

  async deleteObject(key: string): Promise<void> {
    this.objects.delete(key);
  }
}
