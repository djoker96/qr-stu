import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { getStorage } from "@qr/qr-core";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const isDedicatedTestDatabase = /qr_saas_test(?:\?|$)/.test(databaseUrl);
const capture = process.env.CAPTURE_MARKETING_ASSETS === "1";
const assetDir = fileURLToPath(new URL("../public/marketing/", import.meta.url));
const samplePdf = fileURLToPath(new URL("../public/downloads/qr-stu-sample-document.pdf", import.meta.url));

test.skip(!isDedicatedTestDatabase, "Product update E2E chỉ chạy trên database qr_saas_test");
test.describe.configure({ mode: "serial" });

let userId = "";
let workspaceId = "";
let dynamicQrId = "";
let pdfQrId = "";
let menuQrId = "";
let pdfFileId = "";
let originalPdfStorageKey = "";
let dynamicSlug = "";
let pdfSlug = "";
let menuSlug = "";

test.beforeAll(async () => {
  if (capture) await mkdir(assetDir, { recursive: true });
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.insert(schema.users).values({
      emailVerifiedAt: new Date(), email: `marketing-demo-${Date.now()}@e2e.test`, locale: "vi", timezone: "Asia/Ho_Chi_Minh",
    }).returning();
    const workspace = await createWorkspace(db, "QR-Stu Demo", user!.id);
    await db.insert(schema.subscriptions).values({ workspaceId: workspace.id, planTier: "pro" });

    const storedPdf = await getStorage().upload(workspace.id, await readFile(samplePdf), "tai-lieu-a.pdf", "application/pdf");
    const [pdfFile] = await db.insert(schema.files).values({
      workspaceId: workspace.id,
      originalName: storedPdf.originalName,
      mimeType: storedPdf.mimeType,
      sizeBytes: storedPdf.sizeBytes,
      storageKey: storedPdf.storageKey,
    }).returning();

    const [dynamicQr] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace.id, type: "dynamic", status: "active", name: "Chiến dịch Thu 2026",
      contentType: "url", content: { url: "https://example.com/uu-dai-cu" }, slug: `demo-dynamic-${Date.now()}`,
    }).returning();
    const [pdfQr] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace.id, type: "dynamic", status: "active", name: "Catalogue Demo",
      contentType: "pdf", content: { fileId: pdfFile!.id, title: "Catalogue A", description: "Tài liệu demo" }, slug: `demo-pdf-${Date.now()}`,
    }).returning();
    const [menuQr] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace.id, type: "dynamic", status: "active", name: "Menu Bếp Demo",
      contentType: "menu",
      content: {
        restaurantName: "Bếp Demo",
        description: "Menu theo mùa",
        sections: [{ name: "Món chính", description: "", items: [{ name: "Cơm rau củ", translatedName: "", description: "Rau theo mùa", price: "75.000đ", allergens: [] }] }],
        openingHours: [], contacts: { phone: "", email: "", website: "https://example.com" }, socials: [],
      },
      slug: `demo-menu-${Date.now()}`,
    }).returning();

    await db.insert(schema.qrDestinations).values([
      { qrId: dynamicQr!.id, url: "https://example.com/uu-dai-cu", isCurrent: true },
      { qrId: pdfQr!.id, url: `${baseURL}/p/${pdfQr!.id}`, isCurrent: true },
      { qrId: menuQr!.id, url: `${baseURL}/p/${menuQr!.id}`, isCurrent: true },
    ]);
    const now = Date.now();
    await db.insert(schema.qrScanEvents).values(Array.from({ length: 24 }, (_, index) => ({
      messageId: `marketing-demo-${index}`, qrId: dynamicQr!.id, visitorHash: `demo-visitor-${index % 15}`, isBot: false,
      country: index < 18 ? "VN" : "US", region: index < 18 ? "Hồ Chí Minh" : "California",
      city: index < 18 ? "Thành phố Hồ Chí Minh" : "San Jose", language: index % 2 ? "vi" : "en-US",
      device: index % 3 ? "Mobile" : "Desktop", os: index % 3 ? "iOS" : "Windows",
      browser: index % 3 ? "Safari" : "Chrome", utmSource: "newsletter", utmMedium: "email",
      utmCampaign: "thu-2026", scannedAt: new Date(now - index * 3_600_000),
    })));

    userId = user!.id;
    workspaceId = workspace.id;
    dynamicQrId = dynamicQr!.id;
    pdfQrId = pdfQr!.id;
    menuQrId = menuQr!.id;
    pdfFileId = pdfFile!.id;
    originalPdfStorageKey = storedPdf.storageKey;
    dynamicSlug = dynamicQr!.slug!;
    pdfSlug = pdfQr!.slug!;
    menuSlug = menuQr!.slug!;
  } finally {
    await sql.end();
  }
});

test.beforeEach(async ({ context }) => authenticate(context));

test.afterAll(async () => {
  if (!userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const currentFile = await db.query.files.findFirst({ where: eq(schema.files.id, pdfFileId) });
    if (currentFile) await getStorage().delete(currentFile.storageKey).catch(() => {});
    if (currentFile?.storageKey !== originalPdfStorageKey) await getStorage().delete(originalPdfStorageKey).catch(() => {});
    await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId));
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, userId));
    await db.delete(schema.users).where(eq(schema.users.id, userId));
  } finally {
    await sql.end();
  }
});

async function authenticate(context: BrowserContext) {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const session = await createSession(db, userId, { userAgent: "marketing-demo-e2e" });
    await context.addCookies([
      { name: "qr_session", value: session.token, url: baseURL },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL },
    ]);
  } finally {
    await sql.end();
  }
}

async function screenshot(page: Page, name: string) {
  if (!capture) return;
  await page.screenshot({ path: `${assetDir}/raw-${name}.png`, animations: "disabled" });
}

test("đổi URL đích giữ nguyên QR và slug", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 960 });
  await page.goto(`/workspaces/${workspaceId}/qr/${dynamicQrId}`);
  await expect(page.getByText("Chiến dịch Thu 2026", { exact: true }).first()).toBeVisible();
  await expect(page.locator('[data-qr-renderer][data-status="ready"]').first()).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await screenshot(page, "dynamic-before");
  const destination = page.getByPlaceholder("https://example.com");
  await destination.fill("https://example.com/uu-dai-moi");
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === "PUT" && response.url().endsWith(`/api/workspaces/${workspaceId}/qr/${dynamicQrId}/destination`),
  );
  await page.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  expect((await responsePromise).ok()).toBeTruthy();
  await page.evaluate(() => scrollTo(0, 0));
  await screenshot(page, "dynamic-after");

  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const qr = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, dynamicQrId) });
    expect(qr?.slug).toBe(dynamicSlug);
  } finally { await sql.end(); }
});

test("thay PDF giữ nguyên fileId, QR và slug", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 960 });
  await page.goto(`/workspaces/${workspaceId}/qr/${pdfQrId}`);
  await expect(page.getByText("Catalogue Demo", { exact: true }).first()).toBeVisible();
  await expect(page.locator('[data-qr-renderer][data-status="ready"]').first()).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await screenshot(page, "pdf-before");
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles(samplePdf);
  await page.getByRole("button", { name: "Thay PDF", exact: true }).click();
  const replacementStatus = page.getByRole("status").filter({ hasText: "Đã thay PDF và giữ nguyên mã QR." });
  await expect(replacementStatus).toBeVisible();
  await replacementStatus.scrollIntoViewIfNeeded();
  await screenshot(page, "pdf-after");

  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [qr, file] = await Promise.all([
      db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, pdfQrId) }),
      db.query.files.findFirst({ where: eq(schema.files.id, pdfFileId) }),
    ]);
    expect(qr?.slug).toBe(pdfSlug);
    expect((qr?.content as { fileId?: string }).fileId).toBe(pdfFileId);
    expect(file?.id).toBe(pdfFileId);
    expect(file?.storageKey).not.toBe(originalPdfStorageKey);
  } finally { await sql.end(); }
});

test("sửa Menu giữ nguyên QR, slug và URL hosted", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 960 });
  await page.goto(`/workspaces/${workspaceId}/qr/${menuQrId}`);
  await page.getByRole("button", { name: "Sửa nội dung", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sửa nội dung Menu" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Tên nhà hàng").fill("Bếp Mùa Hạ");
  await screenshot(page, "menu-editor");
  await dialog.getByRole("button", { name: "Lưu nội dung", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`/p/${menuQrId}`);
  await expect(page.getByText("Bếp Mùa Hạ", { exact: true })).toBeVisible();
  await screenshot(page, "menu-public");

  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const qr = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, menuQrId) });
    const destination = await db.query.qrDestinations.findFirst({ where: eq(schema.qrDestinations.qrId, menuQrId) });
    expect(qr?.slug).toBe(menuSlug);
    expect((qr?.content as { restaurantName?: string }).restaurantName).toBe("Bếp Mùa Hạ");
    expect(destination?.url).toBe(`${baseURL}/p/${menuQrId}`);
  } finally { await sql.end(); }
});

test("analytics và bulk CSV phản ánh dữ liệu demo và giới hạn Pro", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(`/workspaces/${workspaceId}/qr/${dynamicQrId}`);
  const analytics = page.getByText("Số lượt quét mã QR", { exact: true });
  await expect(analytics).toBeVisible();
  await analytics.scrollIntoViewIfNeeded();
  await screenshot(page, "analytics");

  await page.goto(`/workspaces/${workspaceId}/qr/bulk`);
  await page.locator("textarea").fill("Chi nhánh Q1,https://example.com/q1\nhttps://example.com/q3\nURL lỗi,ftp://example.com");
  await expect(page.getByText("2 hợp lệ", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").getByText("1 lỗi (bỏ qua)", { exact: true })).toBeVisible();
  await expect(page.getByText(/Quota gói: 3\/50/)).toBeVisible();
  await screenshot(page, "bulk-csv");
});
