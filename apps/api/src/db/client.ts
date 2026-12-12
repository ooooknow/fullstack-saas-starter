import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

export function createDatabase(connectionString: string) {
  const pool = new Pool({ connectionString, max: 20 });
  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type AppDatabase = ReturnType<typeof createDatabase>["db"];
