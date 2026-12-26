import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession, generateTOTP } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4100";
const isDedicatedTestDatabase = /qr_saas_test(?:\?|$)/.test(databaseUrl);

test.skip(
  !isDedicatedTestDatabase,
  "Settings E2E chỉ chạy trên database qr_saas_test",
);
test.describe.configure({ mode: "serial" });

let workspaceId = "";
let ownerId = "";
let editorId = "";

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [owner] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: `settings-owner-${crypto.randomUUID()}@e2e.test` }).returning();
    const [editor] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email: `settings-editor-${crypto.randomUUID()}@e2e.test` }).returning();
    const workspace = await createWorkspace(db, "Settings E2E", owner!.id);
    await db.insert(schema.workspaceMembers).values({ workspaceId: workspace.id, userId: editor!.id, role: "editor" });
    ownerId = owner!.id;
    editorId = editor!.id;
    workspaceId = workspace.id;
  } finally {
    await sql.end();
  }
});

test.beforeEach(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    await db.delete(schema.userSessions).where(inArray(schema.userSessions.userId, [ownerId, editorId]));
    await db.update(schema.users).set({ locale: "vi", timezone: "Asia/Ho_Chi_Minh", country: null }).where(eq(schema.users.id, ownerId));
    await db.update(schema.workspaces).set({ name: "Settings E2E", logoUrl: null }).where(eq(schema.workspaces.id, workspaceId));
  } finally {
    await sql.end();
  }
});

test.afterAll(async () => {
  if (!workspaceId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId));
    await db.delete(schema.users).where(eq(schema.users.id, ownerId));
    await db.delete(schema.users).where(eq(schema.users.id, editorId));
  } finally {
    await sql.end();
  }
});

async function authenticate(context: BrowserContext, userId: string, extraSession = false) {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const current = await createSession(db, userId, { userAgent: "settings-current" });
    const extra = extraSession
      ? await createSession(db, userId, { userAgent: "settings-secondary" })
      : null;
    await context.addCookies([
      { name: "qr_session", value: current.token, url: baseURL },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL },
    ]);
    return extra;
  } finally {
    await sql.end();
  }
}

async function openSettings(page: Page) {
  await page.goto(`/workspaces/${workspaceId}/settings`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("workspace-settings-panel")).toBeVisible();
}

async function openBillingSettings(page: Page) {
  await page.goto(`/workspaces/${workspaceId}/settings?tab=billing`);
  await page.waitForLoadState("networkidle");
}

test("lưu tên và logo, validation tên rỗng, dữ liệu còn sau reload", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  await openSettings(page);

  const name = page.getByTestId("workspace-name");
  const save = page.getByRole("button", { name: "Lưu thay đổi", exact: true });
  await name.fill("   ");
  await expect(save).toBeDisabled();

  await name.fill("  QR Studio  ");
  await page.getByTestId("workspace-logo-input").setInputFiles({
    name: "logo.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"8\" height=\"8\"/></svg>"),
  });
  await expect(page.getByRole("img", { name: "Logo workspace" })).toBeVisible();
  await save.click();
  await expect(page.getByText("Đã lưu cài đặt workspace.")).toBeVisible();
  await expect(save).toBeDisabled();
  await name.fill("Another draft");
  await page.getByRole("button", { name: "Huỷ", exact: true }).click();
  await expect(name).toHaveValue("QR Studio");
  await page.reload();
  await expect(name).toHaveValue("QR Studio");
  await expect(page.getByRole("img", { name: "Logo workspace" })).toBeVisible();
});

test("hiển thị lỗi API khi lưu workspace thất bại", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  await openSettings(page);
  await page.route(`**/api/workspaces/${workspaceId}`, async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "failed" }) });
      return;
    }
    await route.continue();
  });
  await page.getByTestId("workspace-name").fill("API failure");
  await page.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  await expect(page.getByText("Lưu thất bại — vui lòng thử lại.")).toBeVisible();
});

test("lưu timezone đầy đủ và đổi ngôn ngữ", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  await openSettings(page);

  const timezone = page.getByTestId("settings-timezone");
  expect(await timezone.locator("option").count()).toBeGreaterThan(100);
  const timezoneResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/account/profile") && response.request().method() === "PATCH",
  );
  await timezone.selectOption("America/New_York");
  await timezoneResponse;
  await page.reload();
  await expect(page.getByTestId("settings-timezone")).toHaveValue("America/New_York");

  await expect(page.getByTestId("settings-locale").locator("option")).toHaveCount(8);
  const localeResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/locale") && response.request().method() === "POST",
  );
  await page.getByTestId("settings-locale").selectOption("en");
  await localeResponse;
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("settings-locale")).toHaveValue("en");
});

test("mở trực tiếp tab thanh toán và lưu quốc gia theo tài khoản", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  await openBillingSettings(page);

  const country = page.getByTestId("billing-country");
  await expect(page.getByRole("button", { name: "Thanh toán", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(country).toHaveValue("");
  await country.selectOption("VN");
  await page.getByRole("button", { name: "Lưu quốc gia thanh toán", exact: true }).click();
  await expect(page.getByText("Đã lưu quốc gia thanh toán.")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("billing-country")).toHaveValue("VN");
});

test("giữ nguyên quốc gia đã lưu khi API cập nhật thất bại", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  await openBillingSettings(page);
  await page.route("**/api/auth/account/profile", async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "failed" }) });
      return;
    }
    await route.continue();
  });

  await page.getByTestId("billing-country").selectOption("US");
  await page.getByRole("button", { name: "Lưu quốc gia thanh toán", exact: true }).click();
  await expect(page.getByText("Không thể lưu quốc gia thanh toán.")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("billing-country")).toHaveValue("");
});

test("hiển thị cài đặt thanh toán vừa màn hình mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticate(page.context(), ownerId);
  await openBillingSettings(page);

  await expect(page.getByTestId("billing-country")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gói hiện tại", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("thu hồi session phụ, giữ session hiện tại", async ({ page }) => {
  await authenticate(page.context(), ownerId, true);
  await openSettings(page);
  await page.getByRole("button", { name: "Tài khoản & Bảo mật", exact: true }).click();
  await expect(page.getByText("Phiên hiện tại")).toBeVisible();
  const revoke = page.getByRole("button", { name: "Thu hồi", exact: true });
  await expect(revoke).toHaveCount(1);
  await revoke.click();
  await expect(page.getByText("Đã thu hồi phiên đăng nhập.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Thu hồi", exact: true })).toHaveCount(0);
});

test("2FA requires the current factor before disabling from settings", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Bật 2FA", exact: true }).click();
  const secret = await page.locator("#totp-secret").innerText();
  const otp = page.getByPlaceholder("Mã 6 số");
  await otp.fill("123a");
  await expect(otp).toHaveValue("123");
  await expect(page.getByRole("button", { name: "Xác nhận", exact: true })).toBeDisabled();
  const digits = generateTOTP(secret);
  await otp.fill(digits.slice(0, 3) + " " + digits.slice(3));
  await otp.press("Enter");
  await expect(page.getByText("Đã bật 2FA.", { exact: true })).toBeVisible();
  expect((await page.request.post("/api/auth/account/2fa")).status()).toBe(409);
  expect((await page.request.delete("/api/auth/account/2fa")).status()).toBe(400);

  const disable = page.getByRole("button", { name: "Tắt 2FA", exact: true });
  await disable.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Tắt 2FA" });
  const factor = dialog.getByRole("textbox");
  await expect(factor).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(disable).toBeFocused();
  await disable.click();
  await factor.fill("wrong");
  await factor.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("Không thể tắt 2FA. Hãy thử lại.");
  await factor.fill(generateTOTP(secret));
  await factor.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Đã tắt 2FA.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Bật 2FA", exact: true })).toBeVisible();
});

test("editor không thấy thao tác phân quyền và không sửa được workspace", async ({ page }) => {
  await authenticate(page.context(), editorId);
  await openSettings(page);
  await page.getByTestId("workspace-name").fill("Editor attempt");
  await page.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  await expect(page.getByText("Lưu thất bại — vui lòng thử lại.")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("workspace-name")).toHaveValue("Settings E2E");
  await page.goto(`/workspaces/${workspaceId}`);
  await expect(page.getByRole("heading", { name: "Thành viên" })).toBeVisible();
  await expect(page.getByText("Mời thành viên mới", { exact: true })).toHaveCount(0);
});

test("settings keyboard keeps workspace draft and skips unavailable controls", async ({ page }) => {
  await authenticate(page.context(), ownerId);
  const hydrationErrors: string[] = [];
  page.on("pageerror", error => {
    if (/hydration/i.test(error.message)) hydrationErrors.push(error.message);
  });
  await openSettings(page);
  expect(hydrationErrors).toEqual([]);
  const panel = page.getByTestId("workspace-settings-panel");
  const name = panel.getByTestId("workspace-name");
  await name.fill("Draft");
  const workspace = panel.getByRole("button", { name: "Workspace", exact: true });
  await workspace.press("ArrowDown");
  await expect(panel.getByRole("button", { name: "Tài khoản & Bảo mật" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(panel.getByRole("button", { name: "Tích hợp & API" })).toBeFocused();
  await expect(panel.getByText("Coming Soon")).toBeVisible();
  await expect(panel.locator("[inert]")).toHaveCount(1);
  await page.keyboard.press("Home");
  await expect(workspace).toBeFocused();
  await expect(name).toHaveValue("Draft");
});

test.describe("settings touch", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 780 }, contextOptions: { reducedMotion: "reduce" } });
  test("reveals selected item and labels switches without motion", async ({ page }) => {
    await authenticate(page.context(), ownerId);
    await openSettings(page);
    const panel = page.getByTestId("workspace-settings-panel");
    await panel.getByRole("button", { name: "Thông báo", exact: true }).tap();
    const news = panel.getByRole("switch", { name: "Tin tức & cập nhật" });
    await expect(panel.getByText("Chỉ xem thử. Các thay đổi không ảnh hưởng đến email bạn nhận.")).toBeVisible();
    await news.tap();
    await expect(news).not.toBeChecked();
    expect(await news.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    await panel.getByRole("button", { name: "Workspace", exact: true }).tap();
    await panel.getByRole("button", { name: "Thông báo", exact: true }).tap();
    await expect(news).not.toBeChecked();
    await page.goto(`/workspaces/${workspaceId}/settings?tab=billing`);
    await expect(panel.getByRole("button", { name: "Thanh toán", exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("account touch", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 780 }, contextOptions: { reducedMotion: "reduce" } });
  test("account deletion requires explicit confirmation and clears the password", async ({ page }) => {
    await authenticate(page.context(), ownerId);
    let requests = 0;
    await page.route("**/api/auth/account/delete", route => {
      requests++;
      return route.fulfill({ status: 400, json: { error: "invalid_credentials" } });
    });
    await page.goto("/settings");
    await page.locator("main summary").first().tap({ timeout: 4000 });
    await expect(page.locator("main details[open]")).toHaveCount(1);
    const remove = page.getByRole("button", { name: "Xóa tài khoản", exact: true });
    await remove.tap();
    const dialog = page.getByRole("dialog", { name: "Xóa tài khoản" });
    const password = dialog.locator('input[type="password"]');
    const submit = dialog.getByRole("button", { name: "Xóa tài khoản" });
    await expect(submit).toBeDisabled();
    expect(await dialog.evaluate(el => el.getAnimations().length)).toBe(0);
    await password.fill("trial value");
    await dialog.getByRole("button", { name: "Huỷ" }).tap();
    await expect(dialog).toBeHidden();
    expect(requests).toBe(0);
    await remove.tap();
    await expect(password).toHaveValue("");
    await password.fill("trial value");
    await submit.tap();
    await expect(dialog.getByRole("alert")).toHaveText("Mật khẩu không đúng.");
    expect(requests).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
