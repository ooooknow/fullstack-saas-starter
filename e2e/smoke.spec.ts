import { expect, test } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://127.0.0.1:4100";
const WEB_URL = process.env.E2E_WEB_URL ?? "http://localhost:3100";
const ADMIN_URL = process.env.E2E_ADMIN_URL ?? "http://localhost:3101";

test.describe("Full-Stack SaaS Starter Smoke E2E", () => {
  test("API /api/v1/health responds with contract payload and x-request-id", async ({
    request,
  }) => {
    const res = await request.get(`${API_URL}/api/v1/health`);
    expect(res.status()).toBe(200);
    expect(res.headers()["x-request-id"]).toBeTruthy();
    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
  });

  test("Web (PC+H5) renders cleanly with zero console/page errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto(WEB_URL);
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("h1")).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test("Admin SPA renders cleanly with zero console/page errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto(ADMIN_URL);
    await expect(page.locator("aside")).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
});
