import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const isDedicatedTestDatabase = /qr_saas_test(?:\?|$)/.test(databaseUrl);
let userId = "";
let workspaceId = "";
let qrId = "";

test.skip(!isDedicatedTestDatabase, "QR detail E2E chỉ chạy trên database qr_saas_test");

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: `qr-detail-${Date.now()}@e2e.test`, locale: "vi" }).returning();
    const workspace = await createWorkspace(db, "QR Detail E2E", user!.id);
    const [qr] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace.id,
      type: "dynamic",
      status: "active",
      name: "QR Detail E2E",
      contentType: "url",
      content: { url: "https://example.com" },
      slug: `detail-${Date.now()}`,
    }).returning();
    await db.insert(schema.qrDestinations).values({ qrId: qr!.id, url: "https://example.com" });
    userId = user!.id;
    workspaceId = workspace.id;
    qrId = qr!.id;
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

test.beforeEach(async ({ context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const session = await createSession(db, userId);
    await context.addCookies([
      { name: "qr_session", value: session.token, url: baseURL },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL },
    ]);
  } finally {
    await sql.end();
  }
});

test("workspace Free keeps a paid QR entry locked", async ({ page }) => {
  await page.goto(`/workspaces/${workspaceId}/qr/new?type=wifi`);
  await expect(page.getByTestId("content-form-wifi")).toHaveCount(0);
  const wifi = page.getByRole("button", { name: /Wi.Fi/i }).first();
  if (process.env.PRO_TRIAL_ENABLED === "true") {
    await expect(wifi).toContainText("Dùng thử 14 ngày");
    await wifi.click();
    await page.getByRole("dialog", { name: /Trải nghiệm Pro/ }).getByText("Để sau").click();
    await expect(page.getByTestId("content-form-wifi")).toHaveCount(0);
  } else {
    await expect(wifi).toHaveAttribute("aria-disabled", "true");
  }
  await page.getByTestId("wizard-navigation").getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByTestId("content-form-url")).toBeVisible();
});

test("a public link draft produces a downloadable PNG in a Free workspace", async ({ page }) => {
  await page.goto("/?type=url#tao-qr");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
  const destination = "https://example.com/thuc-don";
  const creator = page.getByRole("region", { name: "Tạo mã QR mới", exact: true });
  const navigation = creator.getByTestId("wizard-navigation");
  const updatePreview = creator.getByRole("button", { name: "Cập nhật bản xem trước", exact: true });
  await expect(navigation.or(updatePreview)).toBeVisible();

  await creator.getByRole("textbox", { name: "URL", exact: true }).fill(destination);
  if (await navigation.isVisible()) {
    const next = navigation.getByRole("button", { name: "Tiếp tục", exact: true });
    await next.click();
    await next.click();
  }
  await creator.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(page).toHaveURL(baseURL + "/workspaces?resumeQr=1");
  await page.getByRole("main").getByRole("link", { name: /QR Detail E2E/ }).click();
  await expect(page).toHaveURL(baseURL + `/workspaces/${workspaceId}/qr/new?resumeQr=1`);
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  const save = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith(`/api/workspaces/${workspaceId}/qr`));
  await page.getByRole("button", { name: "Tạo mã QR", exact: true }).click();
  const response = await save;
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON().content.url).toBe(destination);
  const modal = page.getByTestId("qr-created-modal");
  if (process.env.PRO_TRIAL_ENABLED === "true") {
    await modal.getByRole("button", { name: /SVG.*Dùng thử 14 ngày/ }).click();
    await page.getByRole("dialog", { name: /Trải nghiệm Pro/ }).getByText("Để sau").click();
    await expect(modal.getByRole("button", { name: /2048.*Dùng thử 14 ngày/ })).toBeEnabled();
  }
  const downloading = page.waitForEvent("download");
  await modal.getByRole("button", { name: "PNG", exact: true }).click();
  const download = await downloading;
  const png = await readFile((await download.path())!);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
});

test("Chi tiết QR chuyển Link đích sang trạng thái đã lưu sau khi API thành công", async ({ page }) => {
  await page.route("**/api/workspaces/*/qr/*/destination", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
  const editDialog = page.getByRole("dialog", { name: "Chỉnh sửa mã QR" });
  await expect(editDialog).toBeVisible();
  await editDialog.getByRole("button", { name: "Đóng" }).click();
  await expect(editDialog).toBeHidden();

  const destination = page.getByPlaceholder("https://example.com");
  const save = page.getByRole("button", { name: "Lưu thay đổi", exact: true });
  await destination.fill("https://example.com/updated-by-e2e");
  await expect(destination).toHaveValue("https://example.com/updated-by-e2e");
  await expect(save).toBeEnabled();
  await save.click();

  await expect(save).toBeDisabled();
});
