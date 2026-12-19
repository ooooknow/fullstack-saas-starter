import { expect, type Page } from "@playwright/test";

const WEB_URL = process.env.E2E_WEB_URL ?? "http://localhost:3100";
const ADMIN_URL = process.env.E2E_ADMIN_URL ?? "http://localhost:3101";

/** 严格守卫：任意 4xx/5xx、pageerror 或 console.error 都视为失败 */
export function attachStrictAuthGuard(page: Page): () => void {
  const unexpectedErrors: string[] = [];

  page.on("pageerror", (err) => unexpectedErrors.push(`pageerror: ${err.message}`));
  page.on("response", (res) => {
    if (res.status() >= 400) {
      unexpectedErrors.push(`HTTP ${res.status()} ${res.url()}`);
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      unexpectedErrors.push(`console.error: ${msg.text()}`);
    }
  });

  return () => {
    expect(unexpectedErrors).toEqual([]);
  };
}

export async function assertNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
}

export async function loginAsPro(page: Page) {
  const proEmail = process.env.TEST_PRO_EMAIL ?? "pro@starter.local";
  const proPassword = process.env.TEST_PRO_PASSWORD ?? "";
  await page.goto(`${WEB_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  await page.locator("#login-email").fill(proEmail);
  await page.locator("#login-password").fill(proPassword);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/dashboard(\?|$)/, { timeout: 20_000 });
  await expect(page.locator("h1")).toBeVisible();
}

export async function loginAsAdmin(page: Page) {
  const adminEmail = process.env.TEST_ADMIN_EMAIL ?? "admin@starter.local";
  const adminPassword = process.env.TEST_ADMIN_PASSWORD ?? "";
  await page.goto(ADMIN_URL, { waitUntil: "domcontentloaded" });
  await page.locator("#admin-email").fill(adminEmail);
  await page.locator("#admin-password").fill(adminPassword);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator("aside")).toBeVisible({ timeout: 20_000 });
}
