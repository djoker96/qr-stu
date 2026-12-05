import { expect, test } from "@playwright/test";
import { captureAnalytics } from "./ga4-test-helper";

const CONSENT_COOKIE = "qr_analytics_consent_v2";
const GA_SCRIPT = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.context().addCookies([{
    name: "NEXT_LOCALE",
    value: "vi",
    url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
  }]);
});

test("declining consent keeps wizard usable without requests to Google Analytics", async ({ page }) => {
  const analytics = await captureAnalytics(page);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Cho phép phân tích truy cập" })).toBeVisible();
  await page.getByRole("button", { name: "Từ chối" }).click();
  await page.reload();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(page.getByTestId("content-form-url")).toBeVisible();
  expect(analytics.scriptRequests).toEqual([]);
  expect(analytics.hits).toEqual([]);
});

test("accepting and withdrawing consent controls page and wizard analytics", async ({ page, baseURL }) => {
  const analytics = await captureAnalytics(page);
  await page.goto("/?token=synthetic-secret&email=fixture%40e2e.test&utm_source=chatgpt.com&utm_medium=referral", {
    referer: "https://chatgpt.com/private?token=synthetic-referrer",
  });
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
  await page.getByRole("button", { name: "Cho phép", exact: true }).click();
  await expect.poll(() => analytics.hits.map((hit) => hit.name)).toEqual(["page_view"]);
  expect(analytics.hits[0]?.params).toMatchObject({
    page_location: `${new URL(baseURL!).origin}/`, page_referrer: "https://chatgpt.com/",
    campaign_source: "chatgpt.com", campaign_medium: "referral",
  });

  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/private-destination");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect.poll(() => analytics.hits.map((hit) => hit.name)).toEqual(["page_view", "qr_tool_start"]);
  expect(JSON.stringify(analytics.hits)).not.toMatch(/synthetic-secret|synthetic-referrer|fixture|private-destination/);

  await page.getByRole("button", { name: "Tùy chọn phân tích" }).click();
  await page.getByRole("button", { name: "Từ chối" }).click();
  await page.reload();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
  expect((await page.context().cookies()).find((cookie) => cookie.name === CONSENT_COOKIE)?.value).toBe("denied");
  expect(analytics.scriptRequests).toHaveLength(1);
  expect(analytics.hits.map((hit) => hit.name)).toEqual(["page_view", "qr_tool_start"]);
});

test("auth pages load no Google Analytics without a choice", async ({ page }) => {
  const analytics = await captureAnalytics(page);
  await page.goto("/login");
  await expect(page.getByRole("region", { name: "Cho phép phân tích truy cập" })).toBeVisible();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
  expect(analytics.scriptRequests).toEqual([]);
});
