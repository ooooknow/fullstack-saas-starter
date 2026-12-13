import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "./client.js";

/**
 * 生产版本化迁移入口（严禁在生产使用 db:push）：
 * - 读取 apps/api/drizzle 下已提交的 SQL 迁移；
 * - drizzle 迁移表保证幂等，重复执行只跳过已应用版本。
 */
const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://starter:starter_dev_only@127.0.0.1:5437/starter_db";

const { db, pool } = createDatabase(databaseUrl);
const migrationsFolder = path.resolve(import.meta.dirname, "../../drizzle");

try {
  await migrate(db, { migrationsFolder });
  console.log("[db:migrate] All migrations applied successfully");
} catch (error) {
  console.error("[db:migrate] Migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
