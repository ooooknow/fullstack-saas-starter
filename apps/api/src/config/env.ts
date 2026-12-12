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
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  return EnvSchema.parse(source);
}
