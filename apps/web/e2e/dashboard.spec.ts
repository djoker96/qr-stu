import { expect, test as base } from "@playwright/test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const test = base.extend<{
  dashboard: { qrId: string; workspaceId: string; downgrade: () => Promise<void> };
}>({
  dashboard: [async ({ context }, run) => {
    const sql = postgres(databaseUrl, { max: 1 });
    const db = drizzle(sql, { schema });
    let userId = "";
    let workspaceId = "";
    try {
      const [user] = await db.insert(schema.users).values({ email: `dashboard-${Date.now()}@e2e.test`, name: "Dashboard test", locale: "vi", emailVerifiedAt: new Date() }).returning();
      userId = user!.id;
      workspaceId = (await createWorkspace(db, "Dashboard test", userId)).id;
      const [qr] = await db.insert(schema.qrCodes).values({ workspaceId, name: "QR dashboard test", type: "dynamic", contentType: "url", status: "active", content: { url: "https://example.com" }, slug: `dashboard-${Date.now()}` }).returning();
      const [subscription] = await db.insert(schema.subscriptions).values({ workspaceId, planTier: "premium", status: "active" }).returning();
      const session = await createSession(db, userId);
      await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }, { name: "NEXT_LOCALE", value: "vi", url: baseURL }]);
      await run({
        qrId: qr!.id,
        workspaceId,
        downgrade: async () => {
          await db.update(schema.subscriptions).set({ planTier: "free" }).where(eq(schema.subscriptions.id, subscription!.id));
        },
      });
    } finally {
      if (workspaceId) await sql`delete from workspaces where id = ${workspaceId}`;
      if (userId) await sql`delete from users where id = ${userId}`;
      await sql.end();
    }
  }, { auto: true }],
});

test.skip(!/qr_saas_test(?:\?|$)/.test(databaseUrl), "Requires dedicated test database");

test("dashboard keeps filters, QR details and plan quotas usable on mobile and desktop", async ({ page, dashboard: { qrId, workspaceId, downgrade } }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/dashboard");
  const content = page.locator("main");
  const period = content.getByRole("button", { name: "30 ngày qua", exact: true });
  const report = content.getByRole("button", { name: "Báo cáo", exact: true });
  expect((await period.boundingBox())!.height).toBe((await report.boundingBox())!.height);
  await period.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const rect = (await menu.boundingBox())!;
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(375);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
  await period.click();
  await expect(menu).toBeVisible();
  await page.mouse.click(360, 600);
  await expect(menu).toBeHidden();
  await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
  await period.click();
  await page.getByRole("menuitem", { name: "Tuỳ chỉnh ngày", exact: true }).click();
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-09-01");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-09-07");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page).toHaveURL(/period=custom&from=2026-09-01&to=2026-09-07/);
  await content.getByRole("button", { name: "Tuỳ chỉnh ngày", exact: true }).click();
  await page.getByRole("menuitem", { name: "7 ngày qua", exact: true }).click();
  await expect(page).toHaveURL(/period=7/);
  await expect(content.getByRole("table")).toBeHidden();
  const qrLink = content.getByRole("link").filter({ hasText: "QR dashboard test" });
  await expect(qrLink).toBeVisible();
  await expect(qrLink).toHaveAttribute("href", `/workspaces/${workspaceId}/qr/${qrId}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const quota = content.locator('[data-slot="card"]').filter({ hasText: "Hạn mức (quota)" });
  await expect(quota.getByText("Không giới hạn", { exact: false })).toHaveCount(2);
  await expect(quota.getByRole("link", { name: "Quản lý gói", exact: true })).toBeVisible();
  await expect(quota.locator(".h-1\\.5")).toHaveCount(0);
  const viewAll = content.getByRole("link", { name: "Xem tất cả", exact: true });
  expect((await viewAll.boundingBox())!.height).toBeGreaterThanOrEqual(32);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(content.getByRole("columnheader", { name: "Lượt quét", exact: true })).toBeVisible();
  const title = content.getByText("Top QR theo lượt quét · 7 ngày qua", { exact: true });
  expect(Math.abs((await title.boundingBox())!.y - (await viewAll.boundingBox())!.y)).toBeLessThan(10);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await downgrade();
  await page.reload();
  await expect(quota.getByRole("link", { name: "Nâng cấp gói", exact: true })).toBeVisible();
  await expect(quota.locator(".h-1\\.5")).toHaveCount(2);
});

test("keyboard inspection follows the selected day and resets when the period changes", async ({ page }) => {
  await page.goto("/dashboard");
  const chart = page.getByRole("slider", { name: "Biểu đồ lượt quét theo ngày" });
  const tip = page.getByRole("tooltip");
  await expect(chart).toHaveAttribute("aria-valuemax", "30");
  await chart.press("Home");
  await expect(chart).toHaveAttribute("aria-valuenow", "1");
  await expect(tip).toContainText("0 lượt quét");
  await chart.press("ArrowRight");
  await expect(chart).toHaveAttribute("aria-valuenow", "2");
  await chart.press("End");
  await expect(chart).toHaveAttribute("aria-valuenow", "30");
  await chart.press("Escape");
  await expect(chart).toBeFocused();
  await expect(tip).toBeHidden();
  await page.getByRole("button", { name: "30 ngày qua" }).click();
  await page.getByRole("menuitem", { name: "7 ngày qua" }).click();
  await expect(chart).toHaveAttribute("aria-valuemax", "7");
  await expect(tip).toBeHidden();
});

test("the last period wins even when the first request is still pending", async ({ page }) => {
  await page.goto("/dashboard");
  const period = page.getByRole("button", { name: "30 ngày qua" });
  let resume!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  await page.route(url => url.pathname === "/dashboard" && url.searchParams.get("period") === "7", async route => {
    await paused;
    await route.continue();
  });
  try {
    await period.click();
    await page.getByRole("menuitem", { name: "7 ngày qua" }).click();
    await expect(period).toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("button", { name: "Báo cáo" })).toBeDisabled();
    await period.click();
    await page.getByRole("menuitem", { name: "30 ngày qua" }).click();
  } finally {
    resume();
  }
  await expect(page).toHaveURL(/period=30/);
  await expect(period).not.toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("button", { name: "Báo cáo" })).toBeEnabled();
});

test("custom period opens ready for typing and clears stale validation on dismissal", async ({ page, dashboard }) => {
  await page.goto("/dashboard");
  const period = page.getByRole("button", { name: "30 ngày qua" });
  const custom = page.getByRole("menuitem", { name: "Tuỳ chỉnh ngày" });
  await page.waitForLoadState("networkidle");
  await period.press("Enter");
  await custom.press("Enter");
  const from = page.getByLabel("Từ ngày", { exact: true });
  await expect(from).toBeFocused();
  await from.fill("2026-03-20");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-03-01");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Khoảng ngày không hợp lệ" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(period).toBeFocused();
  await period.click();
  await custom.click();
  await expect(from).toBeFocused();
  await expect(page.getByText("Khoảng ngày không hợp lệ")).toBeHidden();
  await page.keyboard.press("Escape");
  await dashboard.downgrade();
  await page.reload();
  // This freshly downgraded owner is still eligible for the optional Pro trial.
  if (process.env.PRO_TRIAL_ENABLED === "true") {
    const offer = page.getByRole("button", { name: /Báo cáo.*Dùng thử/ });
    await expect(offer).toBeEnabled();
    await offer.click();
    await expect(page.getByRole("dialog").getByText("Bắt đầu dùng thử miễn phí")).toBeVisible();
  } else {
    await expect(page.getByRole("button", { name: "Báo cáo", exact: true })).toBeDisabled();
  }
});

test("search keeps keyboard focus, removes stale options and opens the chosen QR", async ({ page, dashboard }) => {
  await page.goto("/dashboard");
  const input = page.getByRole("combobox", { name: "Tìm QR, chiến dịch, link" });
  await expect(page.locator("header button:enabled img, aside button:enabled img").first()).toBeAttached();
  await page.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await input.fill("dashboard test");
  await expect(page.getByRole("option").first()).toBeVisible();
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", /.+/);
  await input.press("Escape");
  await expect(input).toBeFocused();
  await expect(input).not.toHaveAttribute("aria-activedescendant", /.+/);
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", /.+/);
  await expect(page.getByRole("option").first()).toBeVisible();
  await input.fill("missing-qr");
  await expect(page.getByRole("option")).toHaveCount(0);
  await input.fill("QR dashboard");
  await expect(page.getByRole("option").first()).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(page).toHaveURL(new RegExp("/qr/" + dashboard.qrId + "$"));
});

test.describe("touch and reduced motion", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 700 }, contextOptions: { reducedMotion: "reduce" } });

  test("tapping either chart edge leaves the day readable within the card", async ({ page }) => {
    await page.goto("/dashboard");
    const chart = page.getByRole("slider", { name: "Biểu đồ lượt quét theo ngày" });
    await expect(chart).toBeVisible();
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    const tip = page.getByRole("tooltip");
    for (const [x, day] of [[box.x + 2, "1"], [box.x + box.width - 2, "30"]] as const) {
      await page.touchscreen.tap(x, box.y + 100);
      await expect(tip).toBeVisible();
      await expect(chart).toHaveAttribute("aria-valuenow", day);
      const rect = (await tip.boundingBox())!;
      expect(rect.height).toBeLessThan(65);
      expect(rect.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(rect.x + rect.width).toBeLessThanOrEqual(box.x + box.width + 1);
      expect(await chart.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    }
    await page.locator("main h1").tap();
    await expect(tip).toBeHidden();
  });

  test("the mobile search fills the top bar, closes and reopens for a touch selection", async ({ page, dashboard }) => {
    await page.goto("/dashboard");
    const header = page.locator("header");
    const launch = header.getByRole("button", { name: "Tìm QR, chiến dịch, link" });
    await expect(launch).toBeVisible();
    await launch.tap();
    const field = header.getByRole("combobox");
    await expect(field).toBeFocused();
    expect((await field.boundingBox())!.width).toBeGreaterThan(180);
    await header.getByRole("button", { name: "Đóng", exact: true }).tap();
    await expect(launch).toBeFocused();
    await launch.tap();
    await field.fill("QR dashboard");
    await expect(header.getByRole("listbox")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await header.getByRole("option").first().tap();
    await expect(page).toHaveURL(new RegExp("/qr/" + dashboard.qrId + "$"));
  });
});
