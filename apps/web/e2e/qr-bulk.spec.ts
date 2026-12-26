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
      email: `qr-bulk-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date(),
    }).returning();
    userId = user!.id;
    workspaceId = (await createWorkspace(db, "Bulk QR", userId)).id;
    await db.insert(schema.subscriptions).values({ workspaceId, planTier: "premium", status: "active" });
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
  await page.goto(`/workspaces/${workspaceId}/qr/bulk`);
  await expect(page.getByRole("heading", { name: "Tạo QR hàng loạt" })).toBeVisible();
});

test("CSV keyboard preview, fix selection, create and export include skipped lines", async ({page}) => {
  const main = page.getByRole("main");
  const input = main.getByRole("textbox", {name:"Danh sách URL"});
  await input.fill("Cửa hàng,example.com/shop\n\nSai,ftp://example.com");
  await main.locator('input[type=file][accept*="csv"]').setInputFiles({
    name:"links.csv", mimeType:"text/csv", buffer:Buffer.from("name,url\nMenu,https://example.com/menu"),
  });
  await main.getByRole("button", {name:/Xem trước.*Menu/}).press("Enter");
  await expect(main.locator("aside")).toContainText("https://example.com/menu");
  await main.getByRole("button", {name:/Chỉnh sửa.*Sai/}).press("Enter");
  await expect(input).toBeFocused();
  expect(await input.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe("Sai,ftp://example.com");
  await main.getByRole("button", {name:"Tạo 2 mã"}).press("Enter");
  await expect(main.getByRole("heading", {name:"Đã tạo 2 mã QR"})).toBeFocused();
  await expect(main.getByRole("row")).toHaveCount(4);
  const download = page.waitForEvent("download");
  await main.getByRole("button", {name:"Xuất CSV"}).press("Enter");
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("URL không hợp lệ");
  expect(csv).toContain("https://example.com/menu");
  await main.getByRole("button", {name:"Chỉnh sửa"}).press("Enter");
  await expect(input).toHaveValue("Sai,ftp://example.com");
});

test.describe("touch", () => {
  test.use({hasTouch:true, contextOptions: { reducedMotion: "reduce" }, viewport:{width:360,height:780}});
  test("preview follows touch without motion or overflow, limit stops submission", async ({page}) => {
    const main = page.getByRole("main");
    const input = main.getByRole("textbox", {name:"Danh sách URL"});
    await input.fill("example.com\nMenu,example.com/menu");
    const preview = main.getByRole("button", {name:/Xem trước.*Menu/});
    await preview.tap();
    await expect(preview).toHaveAttribute("aria-pressed","true");
    await expect(main.locator("aside")).toContainText("https://example.com/menu");
    expect(await main.locator("aside").evaluate(el => el.getAnimations().length)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await input.fill("example.com\n".repeat(201));
    await expect(main.getByRole("button", {name:"Tạo 201 mã"})).toBeDisabled();
  });
});
