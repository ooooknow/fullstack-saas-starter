import { existsSync } from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { config as loadDotenv } from "dotenv";
import { createDatabase } from "./client.js";
import { users } from "./schema.js";

function loadLocalEnvFiles() {
  const rootDir = path.resolve(import.meta.dirname, "../../../..");
  for (const filename of [".env", ".env.test"]) {
    const filePath = path.join(rootDir, filename);
    if (existsSync(filePath)) {
      loadDotenv({ path: filePath, override: filename === ".env.test" });
    }
  }
}

export interface SeedAccountSpec {
  id: string;
  email: string;
  password: string;
  nickname: string;
  role: "USER" | "ADMIN";
  planTier: "FREE" | "PRO";
}

export function resolveSeedAccounts(env: Record<string, string | undefined>): SeedAccountSpec[] {
  return [
    {
      id: "usr_seed_free_001",
      email: env.TEST_FREE_EMAIL ?? "free@starter.local",
      password: env.TEST_FREE_PASSWORD ?? "DevOnly_Free_Password_2026!",
      nickname: "Free Tester",
      role: "USER",
      planTier: "FREE",
    },
    {
      id: "usr_seed_pro_001",
      email: env.TEST_PRO_EMAIL ?? "pro@starter.local",
      password: env.TEST_PRO_PASSWORD ?? "DevOnly_Pro_Password_2026!",
      nickname: "Pro Tester",
      role: "USER",
      planTier: "PRO",
    },
    {
      id: "usr_seed_admin_001",
      email: env.TEST_ADMIN_EMAIL ?? "admin@starter.local",
      password: env.TEST_ADMIN_PASSWORD ?? "DevOnly_Admin_Password_2026!",
      nickname: "Ops Admin",
      role: "ADMIN",
      planTier: "PRO",
    },
  ];
}

async function runSeed() {
  loadLocalEnvFiles();

  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run test account seed script in production environment.");
  }

  const databaseUrl =
    process.env.DATABASE_URL ?? "postgresql://starter:starter_dev_only@127.0.0.1:5437/starter_db";
  const { db, pool } = createDatabase(databaseUrl);

  try {
    const accounts = resolveSeedAccounts(process.env);
    for (const account of accounts) {
      const passwordHash = await bcrypt.hash(account.password, 10);
      await db
        .insert(users)
        .values({
          id: account.id,
          email: account.email,
          passwordHash,
          nickname: account.nickname,
          role: account.role,
          planTier: account.planTier,
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            passwordHash,
            nickname: account.nickname,
            role: account.role,
            planTier: account.planTier,
            updatedAt: new Date(),
          },
        });
    }
    console.log(
      `[db:seed] Upserted ${accounts.length} local test accounts: ${accounts.map((a) => `${a.role}/${a.planTier}:${a.email}`).join(", ")}`,
    );
  } finally {
    await pool.end();
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isEntrypoint) {
  runSeed().catch((err) => {
    console.error("[db:seed] Failed:", err);
    process.exit(1);
  });
}
