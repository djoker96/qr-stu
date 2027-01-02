import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
let userId = "";
let workspaceId = "";
let sessionToken = "";

test.skip(!/qr_saas_test(?:\?|$)/.test(databaseUrl), "Requires dedicated test database");

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.insert(schema.users).values({
      email: `qr-list-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date(),
    }).returning();
    userId = user!.id;
    workspaceId = (await createWorkspace(db, "QR List", userId)).id;
    await db.insert(schema.subscriptions).values({ workspaceId, planTier: "premium", status: "active" });
    const code = { workspaceId, type: "dynamic", contentType: "url", content: { url: "https://example.com" } } as const;
    await db.insert(schema.qrCodes).values([
      { ...code, name: "Menu trà", status: "active", slug: `tea-${Date.now()}`, tags: ["1"] },
      { ...code, name: "Menu bánh", status: "paused", slug: `cake-${Date.now()}` },
      { ...code, name: "Danh thiếp", status: "active", slug: `card-${Date.now()}` },
    ]);
    sessionToken = (await createSession(db, userId)).token;
  } finally {
    await sql.end();
  }
});

test.afterAll(async () => {
  if (!userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    await sql`delete from audit_logs where actor_user_id = ${userId}`;
    await sql`delete from workspaces where id = ${workspaceId}`;
    await sql`delete from users where id = ${userId}`;
  } finally {
    await sql.end();
  }
});

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([
    { name: "qr_session", value: sessionToken, url: baseURL },
    { name: "NEXT_LOCALE", value: "vi", url: baseURL },
    { name: "qr_analytics_consent_v2", value: "denied", url: baseURL },
  ]);
  await page.goto(`/workspaces/${workspaceId}/qr`);
  await expect(page.getByRole("row", { name: /Menu trà/ })).toBeVisible();
});

test("keyboard filters keep the search term, can be cleared individually and respect Back", async ({ page }) => {
  const main = page.getByRole("main");
  const status = main.getByRole("button", { name: "Trạng thái", exact: true });
  await status.press("Enter");
  const all = page.getByRole("menuitemradio", { name: "Tất cả" });
  await expect(all).toBeFocused();
  await all.press("ArrowDown");
  await expect(page.getByRole("menuitemradio", { name: "Đang chạy" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(status).toBeFocused();
  const search = main.getByRole("searchbox");
  await search.fill("Menu");
  await status.click();
  await page.getByRole("menuitemradio", { name: "Đang chạy" }).click();
  await expect(page).toHaveURL(/search=Menu.*status=active/);
  await expect(main.getByRole("row")).toHaveCount(2);
  await main.getByRole("button", { name: "Bỏ lọc Trạng thái" }).click();
  await expect(main.getByRole("row")).toHaveCount(3);
  await expect(status).toBeFocused();
  await page.goBack();
  await expect(main.getByRole("row")).toHaveCount(2);
  await expect(search).toHaveValue("Menu");
  await main.getByRole("button", { name: "Tags", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "1", exact: true }).click();
  await expect(page).toHaveURL(/tag=1/);
});

test("selection stays anchored across layouts, exports the chosen QR and resets on filtering", async ({ page }) => {
  const main = page.getByRole("main");
  const tea = main.getByRole("checkbox", { name: "Menu trà" });
  const all = main.getByRole("checkbox", { name: "Chọn tất cả trên trang" }).first();
  const row = main.getByRole("row", { name: /Menu trà/ });
  // The list slides in on load, so measure the row only once it has come to rest.
  await row.evaluate((element) => Promise.allSettled(element.ownerDocument.getAnimations()
    .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
    .map((animation) => animation.finished)));
  const y = (await row.boundingBox())!.y;
  await tea.press("Space");
  await expect(all).toHaveAttribute("aria-checked", "mixed");
  expect((await row.boundingBox())!.y).toBeCloseTo(y, 0);
  await main.getByRole("button", { name: "Lưới", exact: true }).click();
  await expect(tea).toBeChecked();
  await main.getByRole("checkbox", { name: "Menu bánh" }).click();
  await expect(main.getByText("2 đã chọn")).toBeVisible();
  await expect(main.getByRole("button", { name: "Tạm dừng", exact: true })).toBeDisabled();
  const download = page.waitForEvent("download");
  await main.getByRole("button", { name: "Xuất CSV", exact: true }).click();
  const csv = await download;
  const file = await readFile(await csv.path(), "utf8");
  expect(file).toContain("Menu trà");
  expect(file).toContain("Menu bánh");
  expect(file).not.toContain("Danh thiếp");
  await main.getByRole("button", { name: "Trạng thái", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Đang chạy" }).click();
  await expect(main.getByRole("checkbox", { name: "Menu bánh" })).toHaveCount(0);
  await expect(tea).not.toBeChecked();
  await expect(main.getByText(/đã chọn/)).toHaveCount(0);
});

test("analysts can select and export without gaining write actions, even after the last page shrinks", async ({ page, context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  let analystId = "";
  try {
    const [analyst] = await db.insert(schema.users).values({
      email: `qr-analyst-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date(),
    }).returning();
    analystId = analyst!.id;
    await db.insert(schema.workspaceMembers).values({ workspaceId, userId: analystId, role: "analyst" });
    const session = await createSession(db, analystId);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }]);
    await page.goto(`/workspaces/${workspaceId}/qr?search=Menu&page=2`);
    const main = page.getByRole("main");
    await expect(main.getByRole("row")).toHaveCount(3);
    await expect(main.getByRole("searchbox")).toHaveValue("Menu");
    await main.getByRole("checkbox", { name: "Menu trà" }).click();
    await expect(main.getByRole("button", { name: "Xuất CSV" })).toBeVisible();
    await expect(main.getByRole("button", { name: /Tạo thư mục|Gắn tag|Xoá$|Mở menu|Lưu trữ/ })).toHaveCount(0);
    await main.getByRole("button", { name: "Lưới", exact: true }).click();
    await expect(main.getByRole("checkbox", { name: "Menu trà" })).toBeChecked();
    await expect(main.getByRole("button", { name: /Mở menu/ })).toHaveCount(0);
  } finally {
    if (analystId) await sql`delete from users where id = ${analystId}`;
    await sql.end();
  }
});

test("bulk actions use only visible selected IDs and confirm before deleting", async ({ page }) => {
  const main = page.getByRole("main");
  const calls: {action: string; ids: string[]; tags?: string[]}[] = [];
  await page.route("**/qr/bulk", async route => {
    calls.push(route.request().postDataJSON());
    await route.fulfill({ json: { count: 1 } });
  });
  const id = (await main.getByRole("link", { name: /^Menu bánh/ }).getAttribute("href"))!.split("/").at(-1);
  await main.getByRole("checkbox", { name: "Menu trà" }).click();
  await main.getByRole("button", { name: "Trạng thái", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Tạm dừng" }).click();
  await expect(main.getByRole("row")).toHaveCount(2);
  await main.getByRole("checkbox", { name: "Menu bánh" }).click();
  page.once("dialog", dialog => dialog.dismiss());
  await main.getByRole("button", { name: "Xoá", exact: true }).click();
  await main.getByRole("button", { name: "Gắn tag" }).click();
  const input = page.getByPlaceholder("Nhập tag, cách nhau bằng dấu phẩy...");
  await input.fill("a, b");
  await input.press("Enter");
  await expect(main.getByText("Hoàn thành", { exact: true })).toBeVisible();
  expect(calls).toEqual([{ action: "tag", ids: [id], tags: ["a", "b"] }]);
});

test.describe("narrow touch display with reduced motion", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 780 }, contextOptions: { reducedMotion: "reduce" } });

  test("folder form, dates and sort are reachable and close without changing data", async ({ page }) => {
    const main = page.getByRole("main");
    const folder = main.getByRole("button", { name: "Tạo thư mục", exact: true });
    await folder.tap();
    const form = page.getByRole("dialog", { name: "Tạo thư mục" });
    await expect(form).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(folder).toBeFocused();
    await main.getByRole("button", { name: "Khoảng ngày" }).tap();
    await page.getByLabel("Từ ngày", { exact: true }).fill("2026-08-02");
    await page.getByLabel("Đến ngày", { exact: true }).fill("2026-08-01");
    await page.getByRole("button", { name: "Áp dụng" }).tap();
    await expect(page.getByText("Khoảng ngày không hợp lệ")).toBeVisible();
    await main.getByRole("heading").tap();
    await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveCount(0);
    await main.getByRole("button", { name: "Mới nhất" }).tap();
    const sort = page.getByRole("menuitemradio", { name: "Nhiều lượt quét nhất" });
    await expect(sort).toBeInViewport({ ratio: 1 });
    await sort.tap();
    await expect(page).toHaveURL(/sort=scanCount/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  test("touch actions and multi-select stay in view in both layouts", async ({ page }) => {
    const main = page.getByRole("main");
    // The three test rows share a creation time and can arrive in any order.
    const table = main.locator('[data-slot="table-container"]');
    expect(await table.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const menu = main.getByRole("button", { name: /^Mở menu / }).first();
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.tap();
    await page.getByRole("menuitem", { name: "Thêm vào thư mục" }).tap();
    const create = page.getByRole("menuitem", { name: "Tạo thư mục" });
    await expect(create).toBeInViewport({ ratio: 1 });
    await create.tap();
    await expect(page.getByRole("dialog", { name: "Tạo thư mục" })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await main.getByRole("checkbox", { name: "Menu trà" }).tap();
    await main.getByRole("button", { name: "Lưới", exact: true }).tap();
    await expect(main.getByRole("checkbox", { name: "Menu trà" })).toBeChecked();
    await expect(main.getByText("1 đã chọn")).toBeInViewport({ ratio: 1 });
    expect(await main.evaluate(el => el.getAnimations({ subtree: true }).filter(a => a instanceof CSSAnimation).length)).toBe(0);
    await main.getByRole("button", { name: "Bỏ chọn", exact: true }).tap();
    await expect(main.getByText("1 đã chọn")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});
