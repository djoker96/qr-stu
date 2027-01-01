import { expect, test } from "@playwright/test";

const themeToggleName = "Chọn giao diện sáng, tối hoặc theo hệ thống";

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "vi", url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000" }]);
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
});

test("saved theme survives hydration, reload and public navigation", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => {
    if (!localStorage.getItem("theme")) localStorage.setItem("theme", "dark");
    // The init script can run before the parser creates the root element.
    new MutationObserver((changes) => {
      if (!changes.some((change) => change.target === document.documentElement)) return;
      if (localStorage.getItem("theme") === "dark" && !document.documentElement.classList.contains("dark")) {
        document.documentElement.dataset.themeRegressed = "true";
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: themeToggleName });
  const logo = (path: string) => page.locator(`header img:is([src="${path}"], [src^="${path}?dpl="])`);
  const whiteLogo = logo("/QR-STU-WHITE-LOGO.svg");
  const regularLogo = logo("/QR-STU-LOGO.svg");
  await toggle.click();
  await expect(page.getByRole("menuitem", { name: "Tối", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme-regressed", "true");
  await expect(whiteLogo).toBeVisible();
  await expect(regularLogo).toBeHidden();
  await page.reload();
  await toggle.click();
  await page.getByRole("menuitem", { name: "Sáng", exact: true }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(regularLogo).toBeVisible();
  await page.reload();
  await toggle.click();
  await page.getByRole("menuitem", { name: "Theo hệ thống", exact: true }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.goto("/privacy");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(whiteLogo).toBeVisible();
});

test("theme toggle stays visible without overflowing the header after resize", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: themeToggleName });
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(toggle).toBeVisible();
    const fits = await page.getByRole("banner").evaluate((header) => header.scrollWidth <= window.innerWidth);
    expect(fits).toBe(true);
  }
});
