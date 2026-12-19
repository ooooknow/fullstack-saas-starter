import { z } from "zod";

export const DEV_JWT_ACCESS_SECRET = "dev_access_secret_replace_in_prod_32chars";
export const DEV_JWT_REFRESH_SECRET = "dev_refresh_secret_replace_in_prod_32chars";

const PRODUCTION_SECRET_MIN_LENGTH = 32;

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("127.0.0.1"),
  API_PORT: z.coerce.number().int().positive().default(4100),
  API_PUBLIC_URL: z.string().default("http://localhost:4100"),
  DATABASE_URL: z
    .string()
    .default("postgresql://starter:starter_dev_only@127.0.0.1:5437/starter_db"),
  REDIS_URL: z.string().default("redis://127.0.0.1:6382/0"),
  JWT_ACCESS_SECRET: z.string().min(16).default(DEV_JWT_ACCESS_SECRET),
  JWT_REFRESH_SECRET: z.string().min(16).default(DEV_JWT_REFRESH_SECRET),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  WEB_ORIGIN: z.string().default("http://localhost:3100"),
  ADMIN_ORIGIN: z.string().default("http://localhost:3101"),
  ENABLE_API_DOCS: z.enum(["true", "false"]).optional(),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  COOKIE_DOMAIN: z.string().default(""),
  TRUST_PROXY: z.string().default("false"),
  ADMIN_QUEUE_NAMES: z.string().default(""),
  MFA_ENCRYPTION_KEY: z.string().default(""),
  MFA_ISSUER: z.string().default("SaaS Starter"),
  MFA_RECENT_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
  MFA_ENFORCE_ADMIN: z.enum(["true", "false"]).default("false"),
  EMAIL_PROVIDER: z.enum(["none", "log", "resend"]).default("none"),
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default("SaaS Starter <no-reply@localhost>"),
  PASSWORD_RESET_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  GOOGLE_REDIRECT_URI: z.string().default(""),
  AVATAR_ALLOWED_ORIGINS: z.string().default(""),
  DEMO_MODE: z.enum(["true", "false"]).default("false"),
  LLM_DAILY_GLOBAL_LIMIT: z.coerce.number().int().nonnegative().default(0),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  STORAGE_LOCAL_DIR: z.string().default(".uploads"),
  S3_ENDPOINT: z.string().default(""),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().default(""),
  S3_ACCESS_KEY_ID: z.string().default(""),
  S3_SECRET_ACCESS_KEY: z.string().default(""),
  LLM_BASE_URL: z.string().default("https://api.openai.com/v1"),
  LLM_API_KEY: z.string().default(""),
  LLM_PRIMARY_MODEL: z.string().default("gpt-4o-mini"),
  LLM_FALLBACK_MODEL: z.string().default("gpt-4o-mini"),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(25_000),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  return EnvSchema.parse(source);
}

function assertProductionSecret(name: string, value: string, devDefault: string): void {
  if (value.length < PRODUCTION_SECRET_MIN_LENGTH || value === devDefault) {
    throw new Error(
      `Production safety check failed: ${name} must be at least ${PRODUCTION_SECRET_MIN_LENGTH} characters and must not be the development default`,
    );
  }
}

function assertProductionOrigin(name: string, value: string): void {
  let parsed: URL | undefined;
  try {
    parsed = new URL(value);
  } catch {
    parsed = undefined;
  }
  const isHttpOrigin = parsed?.protocol === "http:" || parsed?.protocol === "https:";
  if (!parsed || !isHttpOrigin || value.includes("*")) {
    throw new Error(
      `Production safety check failed: ${name} must be an explicit http(s) origin without wildcards`,
    );
  }
}

export type TrustProxySetting = boolean | string[];

export function parseTrustProxy(raw: string): TrustProxySetting {
  const value = raw.trim();
  if (!value || value.toLowerCase() === "false") return false;
  if (value.toLowerCase() === "true") return true;
  if (/^\d+$/.test(value)) {
    throw new Error(
      "TRUST_PROXY: numeric hop counts are not supported by Fastify 5; use a proxy CIDR/IP list (e.g. 10.0.0.0/8) or true behind a trusted proxy",
    );
  }
  const list = value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return list.length > 0 ? list : false;
}

/**
 * 生产环境启动强校验（fail fast）：
 * - 拒绝弱于 32 位或仍为开发默认值的 JWT 密钥；
 * - 拒绝通配符 / 非 http(s) 的 CORS 来源；
 * - 配置了 Stripe 私钥却缺少 Webhook 签名密钥时拒止；
 * - 拒绝 TRUST_PROXY=true（防 X-Forwarded-For 伪造）。
 */
export function assertProductionSafety(env: AppEnv): void {
  if (env.NODE_ENV !== "production") return;

  assertProductionSecret("JWT_ACCESS_SECRET", env.JWT_ACCESS_SECRET, DEV_JWT_ACCESS_SECRET);
  assertProductionSecret("JWT_REFRESH_SECRET", env.JWT_REFRESH_SECRET, DEV_JWT_REFRESH_SECRET);
  assertProductionOrigin("WEB_ORIGIN", env.WEB_ORIGIN);
  assertProductionOrigin("ADMIN_ORIGIN", env.ADMIN_ORIGIN);

  if (env.STRIPE_SECRET_KEY.trim().length > 0 && env.STRIPE_WEBHOOK_SECRET.trim().length === 0) {
    throw new Error(
      "Production safety check failed: STRIPE_WEBHOOK_SECRET must be set when STRIPE_SECRET_KEY is configured",
    );
  }

  if (env.TRUST_PROXY.trim().toLowerCase() === "true") {
    throw new Error(
      "Production safety check failed: TRUST_PROXY=true trusts the whole X-Forwarded-For chain; set an explicit proxy CIDR/IP list instead (e.g. 10.0.0.0/8)",
    );
  }
  parseTrustProxy(env.TRUST_PROXY);

  if (env.MFA_ENFORCE_ADMIN === "true" && env.MFA_ENCRYPTION_KEY.trim().length < 16) {
    throw new Error(
      "Production safety check failed: MFA_ENCRYPTION_KEY must be at least 16 characters when MFA_ENFORCE_ADMIN=true",
    );
  }
}
