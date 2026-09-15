import { expect, test } from "@playwright/test";

test("saved theme survives hydration, reload and public navigation", async ({ page }) => {
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "vi", url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000" }]);
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => {
    if (!localStorage.getItem("theme")) localStorage.setItem("theme", "dark");
    new MutationObserver(() => {
      if (localStorage.getItem("theme") === "dark" && !document.documentElement.classList.contains("dark")) {
        document.documentElement.dataset.themeRegressed = "true";
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Chọn giao diện sáng, tối hoặc theo hệ thống" });
  await toggle.click();
  await expect(page.getByRole("menuitem", { name: "Tối", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme-regressed", "true");
  await expect(page.locator('header img[src="/QR-STU-WHITE-LOGO.svg"]')).toBeVisible();
  await expect(page.locator('header img[src="/QR-STU-LOGO.svg"]')).toBeHidden();
  await page.reload();
  await toggle.click();
  await page.getByRole("menuitem", { name: "Sáng", exact: true }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await toggle.click();
  await page.getByRole("menuitem", { name: "Theo hệ thống", exact: true }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.goto("/privacy");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator('header img[src="/QR-STU-WHITE-LOGO.svg"]')).toBeVisible();
  await page.goto("/");
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(toggle).toBeVisible();
    const fits = await page.getByRole("banner").evaluate((header) => header.scrollWidth <= window.innerWidth);
    expect(fits).toBe(true);
  }
});
