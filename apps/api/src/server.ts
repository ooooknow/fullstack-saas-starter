import "dotenv/config";
import { Redis } from "ioredis";
import { buildApp } from "./app.js";
import { assertProductionSafety, loadEnv } from "./config/env.js";
import { createDatabase } from "./db/client.js";
import { RedisTokenBlacklistStore } from "./modules/auth/token-blacklist.js";

const env = loadEnv();
assertProductionSafety(env);
const { db, pool } = createDatabase(env.DATABASE_URL);
const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
const tokenBlacklist = new RedisTokenBlacklistStore(redis);

const app = await buildApp({
  env,
  db,
  redis,
  tokenBlacklist,
  readinessProbe: {
    checkDatabase: async () => {
      await pool.query("SELECT 1");
      return true;
    },
    checkRedis: async () => (await redis.ping()) === "PONG",
  },
});

async function shutdown(signal: string) {
  app.log.info({ signal }, "Gracefully shutting down starter API");
  await app.close();
  await redis.quit();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

try {
  await app.listen({ host: env.API_HOST, port: env.API_PORT });
  app.log.info(`Starter API listening at http://${env.API_HOST}:${env.API_PORT} (docs: /docs)`);
} catch (error) {
  app.log.error(error);
  await redis.quit().catch(() => undefined);
  await pool.end().catch(() => undefined);
  process.exit(1);
}
