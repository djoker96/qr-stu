import { expect, test } from "@playwright/test";
import * as XLSX from "xlsx";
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
      email: `analytics-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date(),
    }).returning();
    userId = user!.id;
    workspaceId = (await createWorkspace(db, "Analytics", userId)).id;
    await db.insert(schema.subscriptions).values({ workspaceId, planTier: "premium", status: "active" });
    const code = { workspaceId, type: "dynamic", contentType: "url", content: { url: "https://example.com" } } as const;
    const codes = await db.insert(schema.qrCodes).values([
      { ...code, name: "Menu trà", status: "active", slug: `tea-${Date.now()}`, tags: ["1"] },
      { ...code, name: "Menu bánh", status: "paused", slug: `cake-${Date.now()}` },
      { ...code, name: "Danh thiếp", status: "active", slug: `card-${Date.now()}` },
    ]).returning();
    await db.insert(schema.qrScanEvents).values(codes.map((qr, i) => ({
      qrId: qr.id, country: "VN", city: i ? "Huế" : "Hà Nội", device: "Mobile", visitorHash: qr.id,
    })));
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
  await page.goto(`/workspaces/${workspaceId}/analytics`);
  await expect(page.getByRole("button", { name: "Menu trà" })).toBeVisible();
});

test("filtered export and city table use the same QR selection", async ({page}) => {
  const main = page.getByRole("main");
  const tea = main.getByRole("button", {name:"Menu trà"});
  await tea.press("Enter");
  await expect(page).toHaveURL(/qr=/);
  const download = page.waitForEvent("download");
  await main.getByRole("button", {name:"CSV", exact:true}).press("Enter");
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("Menu trà");
  expect(csv).not.toContain("Menu bánh");
  const excel = page.waitForEvent("download");
  await main.getByRole("button", {name:"Excel", exact:true}).press("Enter");
  const workbook = XLSX.read(await readFile(await (await excel).path()));
  const sheet = XLSX.utils.sheet_to_csv(workbook.Sheets.Scans!);
  expect(sheet).toContain("Menu trà");
  expect(sheet).not.toContain("Menu bánh");
  await main.getByRole("button", {name:"Thành phố", exact:true}).press("Enter");
  await expect(main.getByRole("cell", {name:"Hà Nội"})).toBeVisible();
  await expect(main.getByRole("cell", {name:"Huế"})).toHaveCount(0);
  await main.getByRole("button", {name:"Tất cả", exact:true}).click();
  await expect(main.getByRole("cell", {name:"Huế"})).toBeVisible();
});

test.describe("touch", () => {
  test.use({hasTouch:true, viewport:{width:360,height:780}, contextOptions: { reducedMotion: "reduce" }});
  test("scan charts support touch, keyboard and period changes without overflow", async ({page}) => {
    const main = page.getByRole("main");
    const chart = main.getByRole("slider", {name:"Biểu đồ cột lượt quét"});
    await chart.tap({position:{x:60,y:100}});
    expect(Number(await chart.getAttribute("aria-valuenow"))).toBeLessThan(10);
    await chart.press("End");
    await expect(chart).toHaveAttribute("aria-valuenow","30");
    await chart.press("ArrowLeft");
    await expect(chart).toHaveAttribute("aria-valuenow","29");
    await main.getByRole("button", {name:"Tuần",exact:true}).tap();
    await expect(chart).toHaveAttribute("aria-valuemax","12");
    expect(await chart.evaluate(el => el.getAnimations({subtree:true}).length)).toBe(0);
    const hours = main.getByRole("slider", {name:"Theo giờ trong ngày"});
    await hours.press("Home");
    await expect(hours).toHaveAttribute("aria-valuetext",/^00:00/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
