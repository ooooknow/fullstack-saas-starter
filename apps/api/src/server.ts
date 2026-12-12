import "dotenv/config";
import { buildApp } from "./app.js";
import { loadEnv } from "./config/env.js";

async function main() {
  const env = loadEnv();
  const app = await buildApp({ env });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Gracefully shutting down API server...");
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ host: env.API_HOST, port: env.API_PORT });
  app.log.info(`API ready at http://${env.API_HOST}:${env.API_PORT} (Docs: /docs)`);
}

main().catch((err) => {
  console.error("Failed to boot API:", err);
  process.exit(1);
});
