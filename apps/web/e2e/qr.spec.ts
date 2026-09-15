import { expect, test } from "@playwright/test";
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
