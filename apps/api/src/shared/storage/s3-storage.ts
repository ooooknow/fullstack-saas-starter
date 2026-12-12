import { createHash, createHmac } from "node:crypto";
import { AppError } from "../errors.js";
import type { PutObjectInput, PutObjectResult, StorageProvider } from "./storage.port.js";

export interface S3StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  fetchImpl?: typeof fetch;
}

function sha256Hex(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

export class S3CompatibleStorageProvider implements StorageProvider {
  readonly driverName = "s3" as const;
  private readonly fetchImpl: typeof fetch;
  private readonly normalizedEndpoint: string;

  constructor(private readonly config: S3StorageConfig) {
    if (!config.endpoint || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
      throw new AppError(
        500,
        "STORAGE_NOT_CONFIGURED",
        "S3 storage requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY",
      );
    }
    this.normalizedEndpoint = config.endpoint.replace(/\/+$/, "");
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private signRequest(params: {
    method: "PUT" | "GET" | "DELETE";
    key: string;
    payload: Buffer;
    contentType?: string;
  }): { url: string; headers: Record<string, string> } {
    const cleanKey = params.key.replace(/^\/+/, "");
    const encodedKey = cleanKey
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
    const url = new URL(`${this.normalizedEndpoint}/${this.config.bucket}/${encodedKey}`);
    const { amzDate, dateStamp } = formatAmzDate(new Date());
    const payloadHash = sha256Hex(params.payload);

    const headers: Record<string, string> = {
      host: url.host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
    };
    if (params.contentType) {
      headers["content-type"] = params.contentType;
    }

    const sortedKeys = Object.keys(headers).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join("");
    const signedHeaders = sortedKeys.join(";");
    const canonicalRequest = [
      params.method,
      url.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${this.config.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = hmacSha256(`AWS4${this.config.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.config.region);
    const kService = hmacSha256(kRegion, "s3");
    const kSigning = hmacSha256(kService, "aws4_request");
    const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

    headers.authorization = `AWS4-HMAC-SHA256 Credential=${this.config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return { url: url.toString(), headers };
  }

  async putObject(input: PutObjectInput): Promise<PutObjectResult> {
    const { url, headers } = this.signRequest({
      method: "PUT",
      key: input.key,
      payload: input.body,
      contentType: input.contentType,
    });
    const response = await this.fetchImpl(url, {
      method: "PUT",
      headers,
      body: new Uint8Array(input.body),
    });
    if (!response.ok) {
      throw new AppError(502, "STORAGE_UPLOAD_FAILED", `S3 upload failed (${response.status})`);
    }
    return { key: input.key, sizeBytes: input.body.byteLength };
  }

  async getObject(key: string): Promise<Buffer> {
    const { url, headers } = this.signRequest({
      method: "GET",
      key,
      payload: Buffer.alloc(0),
    });
    const response = await this.fetchImpl(url, { method: "GET", headers });
    if (response.status === 404) {
      throw new AppError(404, "STORAGE_OBJECT_NOT_FOUND", "Stored object not found");
    }
    if (!response.ok) {
      throw new AppError(502, "STORAGE_READ_FAILED", `S3 read failed (${response.status})`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async deleteObject(key: string): Promise<void> {
    const { url, headers } = this.signRequest({
      method: "DELETE",
      key,
      payload: Buffer.alloc(0),
    });
    const response = await this.fetchImpl(url, { method: "DELETE", headers });
    if (!response.ok && response.status !== 404) {
      throw new AppError(502, "STORAGE_DELETE_FAILED", `S3 delete failed (${response.status})`);
    }
  }
}
