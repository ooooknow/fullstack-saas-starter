import fs from "node:fs";
import path from "node:path";
import { expect, test as setup } from "@playwright/test";

const AUTH_DIR = path.resolve(process.cwd(), "e2e/.auth");
const API_URL = (process.env.E2E_API_URL ?? "http://localhost:4100").replace(
  "127.0.0.1",
  "localhost",
);
const WEB_URL = process.env.E2E_WEB_URL ?? "http://localhost:3100";
const ADMIN_URL = process.env.E2E_ADMIN_URL ?? "http://localhost:3101";

/**
 * 一次登录写入 e2e/.auth/*.json 供下游业务 E2E 复用 storageState。
 * 因后端实行原子 Refresh Token 轮换（Redis SET NX EX 一次性消费），
 * 按「用例 × 视口」独立签发不同槽位的 Refresh Cookie，避免并发/顺序重放冲突。
 */
setup("prepare storageState fixtures for web and admin", async ({ browser }) => {
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const proEmail = process.env.TEST_PRO_EMAIL ?? "pro@starter.local";
  const proPassword = process.env.TEST_PRO_PASSWORD ?? "";
  const adminEmail = process.env.TEST_ADMIN_EMAIL ?? "admin@starter.local";
  const adminPassword = process.env.TEST_ADMIN_PASSWORD ?? "";

  if (!proPassword || !adminPassword) {
    setup.skip(
      true,
      "Set TEST_PRO_PASSWORD and TEST_ADMIN_PASSWORD in .env.test to run auth setup",
    );
  }

  for (const slot of ["pro-desktop", "pro-mobile"]) {
    const context = await browser.newContext();
    const res = await context.request.post(`${API_URL}/api/v1/auth/login`, {
      data: { email: proEmail, password: proPassword },
    });
    expect(res.status()).toBe(200);
    const page = await context.newPage();
    await page.goto(`${WEB_URL}/login`, { waitUntil: "domcontentloaded" });
    await context.storageState({ path: path.join(AUTH_DIR, `${slot}.json`) });
    await context.close();
  }

  for (const slot of ["admin-desktop", "admin-mobile"]) {
    const context = await browser.newContext();
    const res = await context.request.post(`${API_URL}/api/v1/auth/login`, {
      data: { email: adminEmail, password: adminPassword },
    });
    expect(res.status()).toBe(200);
    const page = await context.newPage();
    await page.goto(ADMIN_URL, { waitUntil: "domcontentloaded" });
    await context.storageState({ path: path.join(AUTH_DIR, `${slot}.json`) });
    await context.close();
  }
});
