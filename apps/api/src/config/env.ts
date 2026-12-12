import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("127.0.0.1"),
  API_PORT: z.coerce.number().int().positive().default(4100),
  DATABASE_URL: z
    .string()
    .default("postgresql://starter:starter_dev_only@127.0.0.1:5437/starter_db"),
  REDIS_URL: z.string().default("redis://127.0.0.1:6382/0"),
  JWT_ACCESS_SECRET: z.string().min(16).default("dev_access_secret_replace_in_prod_32chars"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev_refresh_secret_replace_in_prod_32chars"),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  WEB_ORIGIN: z.string().default("http://localhost:3100"),
  ADMIN_ORIGIN: z.string().default("http://localhost:3101"),
  ENABLE_API_DOCS: z.enum(["true", "false"]).optional(),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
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
