import { expect, test, type BrowserContext } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4100";
const isDedicatedTestDatabase = /qr_saas_test(?:\?|$)/.test(databaseUrl);

test.skip(!isDedicatedTestDatabase, "QR analytics E2E chỉ chạy trên database qr_saas_test");
test.describe.configure({ mode: "serial" });

let userId = "";
let workspaceId = "";
let qrId = "";

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    await sql`TRUNCATE workspace_members, workspaces, users RESTART IDENTITY CASCADE`;
    const [user] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(),
      email: `qr-analytics-${Date.now()}@e2e.test`, locale: "vi", timezone: "Asia/Ho_Chi_Minh",
    }).returning();
    const workspace = await createWorkspace(db, "QR Analytics E2E", user!.id);
    await db.insert(schema.subscriptions).values({ workspaceId: workspace.id, planTier: "pro" });
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace.id, type: "dynamic", status: "active", name: "QR Hội nghị 2026",
      contentType: "url", content: { url: "https://example.com/event" }, slug: `analytics-${Date.now()}`,
    }).returning();
    await db.insert(schema.qrDestinations).values({ qrId: qr!.id, url: "https://example.com/event?utm_source=newsletter" });
    const now = Date.now();
    await db.insert(schema.qrScanEvents).values(Array.from({ length: 8 }, (_, index) => ({
      messageId: `e2e-${index}`, qrId: qr!.id, visitorHash: `visitor-${index % 6}`, isBot: false,
      country: index < 6 ? "VN" : "US", region: index < 6 ? "Hồ Chí Minh" : "California",
      city: index < 6 ? "Thành phố Hồ Chí Minh" : "San Jose", language: index % 2 ? "vi" : "en-US",
      device: index % 2 ? "Mobile" : "Desktop", os: index % 2 ? "iOS" : "Windows",
      browser: index % 2 ? "Safari" : "Chrome", utmSource: "newsletter", utmMedium: "email",
      utmCampaign: "launch-2026", utmTerm: "qr", utmContent: index % 2 ? "hero" : "footer",
      scannedAt: new Date(now - index * 3_600_000),
    })));
    userId = user!.id;
    workspaceId = workspace.id;
    qrId = qr!.id;
  } finally { await sql.end(); }
});

test.afterAll(async () => {
  if (!userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId));
    await db.delete(schema.users).where(eq(schema.users.id, userId));
  }
  finally { await sql.end(); }
});

async function authenticate(context: BrowserContext) {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const session = await createSession(db, userId, { userAgent: "qr-analytics-e2e" });
    await context.addCookies([
      { name: "qr_session", value: session.token, url: baseURL },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL },
    ]);
  } finally { await sql.end(); }
}

test("hiển thị và lọc analytics QR trên desktop, mobile và bàn phím", async ({ page }) => {
  await authenticate(page.context());
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  await expect(page.getByText("Số lượt quét mã QR", { exact: true })).toBeVisible();
  await expect(page.getByText("Asia/Ho_Chi_Minh", { exact: true })).toBeVisible();
  await expect(page.getByText("QR Hội nghị 2026", { exact: true }).first()).toBeVisible();

  const locationTabs = page.getByRole("tablist", { name: "Vị trí" });
  await locationTabs.getByRole("tab", { name: "Khu vực" }).click();
  await expect(page.getByText(/^Hồ Chí Minh/)).toBeVisible();
  await locationTabs.getByRole("tab", { name: "Thành phố" }).click();
  await expect(page.getByText(/^Thành phố Hồ Chí Minh/)).toBeVisible();
  await page.getByRole("tablist", { name: "UTM" }).getByRole("tab", { name: "Chiến dịch" }).click();
  await expect(page.getByText("launch-2026", { exact: true })).toBeVisible();

  const heatCells = page.getByRole("button", { name: /lượt quét/ });
  await expect(heatCells).toHaveCount(168);
  await heatCells.first().focus();
  await expect(heatCells.first()).toBeFocused();

  const period = page.getByLabel("Khoảng thời gian");
  await period.selectOption("custom");
  await expect(page.getByLabel("Từ ngày")).toBeVisible();
  await page.getByLabel("Từ ngày").fill("2026-09-01");
  await page.getByLabel("Đến ngày").fill("2026-09-30");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page).toHaveURL(/period=custom&from=2026-09-01&to=2026-09-30/);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("Bản đồ nhiệt hoạt động", { exact: true }).first()).toBeVisible();
});
