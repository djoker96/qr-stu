import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";

const email = process.env.E2E_EMAIL;
const workspaceId = process.env.E2E_WORKSPACE_ID;
const qrId = process.env.E2E_QR_ID;
const databaseUrl = process.env.DATABASE_URL ?? "postgres://qr:qr@localhost:5432/qr_saas";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";

test.skip(!email || !workspaceId || !qrId, "Thiếu thông tin tài khoản/QR E2E");

test.beforeEach(async ({ context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email!)).limit(1);
    expect(user).toBeDefined();
    const session = await createSession(db, user!.id);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }]);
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
