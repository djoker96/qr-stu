import { expect, test } from "@playwright/test";

const CONSENT_KEY = "qrstudio:analytics-consent:v1";
const GA_SCRIPT = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.context().addCookies([{
    name: "NEXT_LOCALE",
    value: "vi",
    url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
  }]);
});

test("does not load Google Analytics when consent is declined", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("region", { name: "Cho phép phân tích truy cập" })).toBeVisible();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);

  await page.getByRole("button", { name: "Từ chối" }).click();
  await expect(page.getByRole("region", { name: "Cho phép phân tích truy cập" })).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), CONSENT_KEY)).toBe("denied");

  await page.reload();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
});

test("loads Google Analytics only after consent is granted", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Cho phép phân tích" }).click();

  await expect(page.locator(GA_SCRIPT)).toHaveAttribute("src", /G-JW9DME4QFX/);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), CONSENT_KEY)).toBe("granted");
});

test("does not show the public-site consent banner on auth pages", async ({ page }) => {
  await page.goto("/login");

  await expect(page.getByRole("region", { name: "Cho phép phân tích truy cập" })).toHaveCount(0);
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
});
