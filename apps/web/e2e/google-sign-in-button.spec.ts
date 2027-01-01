import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addCookies([{
    name: "NEXT_LOCALE",
    value: "vi",
    url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
  }]);
});

for (const route of ["login", "register"] as const) {
  for (const theme of ["light", "dark"] as const) {
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      test(`Google ${route}: ${theme}, motion ${reducedMotion}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme, reducedMotion });
        await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(`/${route}?next=${encodeURIComponent("/dashboard?tab=qr")}`);

        const google = page.locator('a[href^="/api/auth/oauth/google?"]');
        const status = google.locator("..").getByRole("status");
        await expect(google).toHaveAccessibleName(route === "login" ? "Đăng nhập với Google" : "Đăng ký với Google");
        await expect(google).toHaveAttribute("href", "/api/auth/oauth/google?next=%2Fdashboard%3Ftab%3Dqr");
        await expect(google).toBeVisible();
        await expect(google.locator("svg").first()).toBeVisible();
        await expect(google).toHaveCSS("height", "40px");
        await expect(google).toHaveCSS("border-radius", "20px");
        await expect(google).toHaveCSS("font-family", await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily));
        await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*dark)/);
        const idleWidth = (await google.boundingBox())!.width;
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
        await page.screenshot({ path: `/tmp/qr-stu-google-${route}-${theme}-${reducedMotion}-idle.png` });

        let requests = 0;
        await page.route("**/api/auth/oauth/google?**", async (request) => {
          requests += 1;
          await request.fulfill({ status: 302, headers: { location: "/login?error=oauth_cancelled" }, body: "" });
        });
        // Keep the first activation on-page to inspect motion before testing native navigation.
        await page.evaluate(() => window.addEventListener("click", (event) => event.preventDefault(), { once: true }));
        await google.focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        await expect(google).toBeFocused();
        await expect(google).toHaveCSS("outline-style", "solid");
        await page.keyboard.press("Enter");
        await expect(google).toHaveAttribute("aria-busy", "true");
        await expect(status).toHaveText("Đang kết nối…");
        await expect.poll(async () => (await google.boundingBox())!.width).toBeLessThan(idleWidth);
        await page.keyboard.press("Enter");
        expect(requests).toBe(0);
        const spinning = () => google.locator("svg g").evaluate((el) => el.getAnimations().some((animation) => animation.playState === "running"));
        await expect.poll(spinning).toBe(reducedMotion === "no-preference");
        await page.screenshot({ path: `/tmp/qr-stu-google-${route}-${theme}-${reducedMotion}.png` });

        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
        await expect(google).not.toHaveAttribute("aria-busy");
        await expect(status).toBeEmpty();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/login\?error=oauth_cancelled$/);
        expect(requests).toBe(1);
        await expect(page.getByText("Bạn đã hủy đăng nhập Google.", { exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: "Đăng nhập với Google", exact: true })).not.toHaveAttribute("aria-busy");
      });
    }
  }
}
