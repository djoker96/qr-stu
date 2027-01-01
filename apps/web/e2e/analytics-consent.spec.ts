import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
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
  await expect(page.getByRole("dialog", { name: "Cho phép phân tích truy cập" })).toBeVisible();
  await page.getByRole("button", { name: "Từ chối" }).click();
  await page.reload();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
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

  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/private-destination");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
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
  await expect(page.getByRole("dialog", { name: "Cho phép phân tích truy cập" })).toBeVisible();
  await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
  expect(analytics.scriptRequests).toEqual([]);
});

test("accepting consent hides the prompt and floating icon after reload", async ({ page, context }) => {
  await captureAnalytics(page);
  await page.goto("/login");
  await page.getByRole("button", { name: "Cho phép", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "Cho phép phân tích truy cập" });
  const preferences = page.getByRole("button", { name: "Tùy chọn phân tích", exact: true });
  await expect(dialog).toHaveCount(0);
  await expect(preferences).toHaveText("Tùy chọn phân tích");
  await expect(preferences).not.toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect((await context.cookies()).find((cookie) => cookie.name === CONSENT_COOKIE)?.value).toBe("granted");
  await expect(page.locator(GA_SCRIPT)).toHaveCount(1);

  await page.reload();
  await expect(preferences).toHaveText("Tùy chọn phân tích");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(GA_SCRIPT)).toHaveCount(1);

  await preferences.scrollIntoViewIfNeeded();
  await preferences.focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("switch", { name: "Phân tích", exact: true })).toBeChecked();
  await dialog.getByRole("button", { name: "Lưu lựa chọn", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(preferences).toBeFocused();
});

test("cookie announcements preserve the password-reset success notification", async ({ page }) => {
  await page.route("**/api/auth/reset/confirm", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ status: "ok" }),
  }));
  await page.goto("/reset?token=synthetic-reset-token");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("Changed-password1!");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đã đổi mật khẩu");
});

for (const theme of ["light", "dark"] as const) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`cookie preferences: ${theme}, motion ${reducedMotion}`, async ({ page, context }) => {
      const analytics = await captureAnalytics(page);
      await page.emulateMedia({ colorScheme: theme, reducedMotion });
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto("/login");

      const dialog = page.getByRole("dialog", { name: "Cho phép phân tích truy cập" });
      await expect(dialog).toBeVisible();
      expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
      await expect(dialog.getByRole("switch")).toHaveCount(0);
      await expect(dialog.getByRole("link", { name: "Chính sách bảo mật" })).toHaveAttribute("href", /\/privacy$/);
      await expect(dialog).toHaveCSS("font-family", await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily));
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*dark)/);

      await dialog.getByRole("button", { name: "Tùy chọn", exact: true }).focus();
      await page.keyboard.press("Enter");
      const essential = dialog.getByRole("switch", { name: "Thiết yếu", exact: true });
      const optional = dialog.getByRole("switch", { name: "Phân tích", exact: true });
      await expect(essential).toBeChecked();
      await expect(essential).toBeDisabled();
      await expect(optional).not.toBeChecked();
      await expect(optional).toBeFocused();
      await expect(dialog.getByRole("switch")).toHaveCount(2);
      await page.keyboard.press("Space");
      await expect(optional).toBeChecked();
      expect(analytics.scriptRequests).toEqual([]);
      expect(analytics.hits).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await dialog.screenshot({ path: `/tmp/qr-stu-cookie-${theme}-${reducedMotion}-settings.png`, animations: "disabled" });
      expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);

      await dialog.getByRole("button", { name: "Lưu lựa chọn", exact: true }).click();
      await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === CONSENT_COOKIE)?.value).toBe("granted");
      await expect.poll(() => analytics.hits.map((hit) => hit.name)).toEqual(["page_view"]);
      const reopen = page.getByRole("button", { name: "Tùy chọn phân tích", exact: true });
      await expect(dialog).toHaveCount(0);
      await expect(reopen).toHaveText("Tùy chọn phân tích");
      await reopen.scrollIntoViewIfNeeded();
      await reopen.focus();
      await expect(reopen).toBeInViewport();
      await page.keyboard.press("Space");
      await expect(optional).toBeChecked();
      await expect(optional).toBeFocused();
      await page.keyboard.press("Space");
      await expect(optional).not.toBeChecked();
      expect((await context.cookies()).find((cookie) => cookie.name === CONSENT_COOKIE)?.value).toBe("granted");

      await page.evaluate(() => {
        localStorage.setItem("qrstudio:ga4:consent-test", "synthetic");
        sessionStorage.setItem("qrstudio:ga4:consent-test", "synthetic");
        document.cookie = "_ga=synthetic; Path=/";
      });
      await dialog.getByRole("button", { name: "Lưu lựa chọn", exact: true }).click();
      await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === CONSENT_COOKIE)?.value).toBe("denied");
      await expect(reopen).toBeFocused();
      expect(await page.evaluate(() => [localStorage, sessionStorage].every((storage) => storage.getItem("qrstudio:ga4:consent-test") === null))).toBe(true);
      expect((await context.cookies()).some((cookie) => cookie.name === "_ga")).toBe(false);
      await page.reload();
      await expect(reopen).toBeVisible();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator(GA_SCRIPT)).toHaveCount(0);
      expect(analytics.scriptRequests).toHaveLength(1);
      expect(analytics.hits.map((hit) => hit.name)).toEqual(["page_view"]);
    });
  }
}
