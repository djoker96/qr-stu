import { expect, test, type BrowserContext } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";
import { ANALYTICS_CONSENT } from "../lib/ga4";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4100";
const isDedicatedTestDatabase = /qr_saas_test(?:\?|$)/.test(databaseUrl);

test.skip(!isDedicatedTestDatabase, "QR analytics E2E chỉ chạy trên database qr_saas_test");
test.describe.configure({ mode: "serial" });

let userId = "";
let workspaceId = "";
let qrId = "";
let menuQrId = "";

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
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
      messageId: `e2e-${qr!.id}-${index}`, qrId: qr!.id, visitorHash: `visitor-${index % 6}`, isBot: false,
      country: index < 6 ? "VN" : "US", region: index < 6 ? "Hồ Chí Minh" : "California",
      city: index < 6 ? "Thành phố Hồ Chí Minh" : "San Jose", language: index % 2 ? "vi" : "en-US",
      device: index % 2 ? "Mobile" : "Desktop", os: index % 2 ? "iOS" : "Windows",
      browser: index % 2 ? "Safari" : "Chrome", utmSource: "newsletter", utmMedium: "email",
      utmCampaign: "launch-2026", utmTerm: "qr", utmContent: index % 2 ? "hero" : "footer",
      scannedAt: new Date(now - index * 3_600_000),
    })));
    const [menu] = await db.insert(schema.qrCodes).values({
      workspaceId: workspace.id, type: "dynamic", status: "active", name: "Menu E2E",
      contentType: "menu", content: { restaurantName: "Quán mẫu", sections: [] }, slug: `menu-analytics-${Date.now()}`,
    }).returning();
    menuQrId = menu!.id;
    await db.insert(schema.qrDestinations).values({ qrId: menuQrId, url: `${baseURL}/p/${menuQrId}` });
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
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, userId));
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
      { name: ANALYTICS_CONSENT, value: "denied", url: baseURL },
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
  await expect(page.getByRole("status").filter({ hasText: "Thứ 2, 0:00" })).toBeVisible();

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


test("clipboard failure and rules loading failure expose recovery instead of success or empty state", async ({ page }) => {
  await authenticate(page.context());
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) },
  }));
  await page.getByRole("button", { name: "Sao chép liên kết", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Không thể sao chép" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Short link", exact: true })).toHaveValue(/https?:\/\//);
  await expect(page.getByRole("status").filter({ hasText: "Đã sao chép liên kết" })).toHaveCount(0);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    configurable: true, value: { writeText: () => Promise.resolve() },
  }));
  await page.getByRole("button", { name: "Sao chép liên kết", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã sao chép liên kết" })).toHaveCount(1);
  await expect(page.getByRole("alert").filter({ hasText: "Không thể sao chép" })).toHaveCount(0);

  await page.route("**/rules", (route) => route.fulfill({ status: 503, json: {} }));
  await page.getByRole("tab", { name: "Redirect rules", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Không thể tải redirect rules" })).toBeVisible();
  await expect(page.getByText("Chưa có redirect rules", { exact: true })).toHaveCount(0);
  await page.unroute("**/rules");
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByText("Chưa có redirect rules", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Thêm rule", exact: true }).click();
  const country = page.getByRole("button", { name: "VN", exact: true });
  await country.click();
  await expect(country).toHaveAttribute("aria-pressed", "true");
  await country.click();
  await expect(country).toHaveAttribute("aria-pressed", "false");
});

test("both QR edit dialogs fit short mobile viewports, trap focus and restore it on Escape", async ({ page }) => {
  await authenticate(page.context());
  await page.setViewportSize({ width: 375, height: 600 });
  for (const [id, triggerName, saveName] of [[qrId, "Chỉnh sửa", "Lưu thay đổi"], [menuQrId, "Sửa nội dung", "Lưu nội dung"]]) {
    await page.goto(`/workspaces/${workspaceId}/qr/${id}`);
    const trigger = page.getByRole("button", { name: triggerName, exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    const bounds = (await dialog.boundingBox())!;
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(600);
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press("Shift+Tab");
      await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
    }
    const save = dialog.getByRole("button", { name: saveName, exact: true });
    await save.scrollIntoViewIfNeeded();
    expect((await save.boundingBox())!.y + (await save.boundingBox())!.height).toBeLessThanOrEqual(600);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
});

test("QR edit protects drafts and patches only changed fields", async ({ page }) => {
  await authenticate(page.context());
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  const trigger = page.getByRole("button", { name: "Chỉnh sửa", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Lưu thay đổi" });
  await expect(save).toBeDisabled();
  const name = dialog.locator("#edit-qr-name");
  await name.fill("QR Hội nghị mới");
  await name.press("Escape");
  await expect(dialog.getByRole("button", { name: "Tiếp tục chỉnh sửa" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(name).toHaveValue("QR Hội nghị mới");
  const patch = page.waitForRequest(req => req.method() === "PATCH" && req.url().endsWith("/qr/" + qrId));
  await save.click();
  expect((await patch).postDataJSON()).toEqual({ name: "QR Hội nghị mới" });
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "QR Hội nghị mới" })).toBeVisible();
});

test.describe("QR edit touch", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 600 }, contextOptions: { reducedMotion: "reduce" } });
  test("discard stays reachable and reopens clean", async ({ page }) => {
    await authenticate(page.context());
    await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
    const trigger = page.getByRole("button", { name: "Chỉnh sửa", exact: true });
    await trigger.tap();
    const dialog = page.getByRole("dialog");
    const name = dialog.locator("#edit-qr-name");
    const before = await name.inputValue();
    await name.fill("Nháp");
    const cancel = dialog.getByRole("button", { name: "Huỷ", exact: true });
    await expect(cancel).toBeInViewport({ ratio: 1 });
    await cancel.tap();
    await dialog.getByRole("button", { name: "Bỏ thay đổi", exact: true }).tap();
    await expect(dialog).toBeHidden();
    await trigger.tap();
    await expect(name).toHaveValue(before);
    expect(await dialog.evaluate(el => el.getAnimations().length)).toBe(0);
  });
});

test("destination saves with Enter and Escape restores the latest saved URL", async ({ page }) => {
  await authenticate(page.context());
  await page.route("**/qr/*/destination", route => route.fulfill({ json: { ok: true } }));
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  const field = page.getByPlaceholder("https://example.com", { exact: true });
  await field.fill("https://example.com/saved");
  await field.press("Enter");
  await expect(page.getByText("Đã lưu thay đổi.", { exact: true })).toBeVisible();
  await field.fill("https://example.com/next");
  await field.press("Escape");
  await expect(field).toHaveValue("https://example.com/saved");
});

test("editing a scheduled link keeps local time and only changes a password on request", async ({ page }) => {
  await authenticate(page.context());
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  const edit = page.getByRole("button", { name: "Chỉnh sửa", exact: true });
  const dialog = page.getByRole("dialog");
  const start = dialog.getByLabel("Bắt đầu", { exact: true });
  const expiry = dialog.getByLabel("Ngày hết hạn", { exact: true });
  const password = dialog.locator('input[type="password"]');
  async function save() {
    const updated = page.waitForResponse(res => res.request().method() === "PATCH" && res.url().endsWith("/qr/" + qrId));
    await dialog.getByRole("button", { name: "Lưu thay đổi" }).click();
    const response = await updated;
    expect(response.ok()).toBe(true);
    await expect(dialog).toBeHidden();
    return response.request().postDataJSON();
  }
  await edit.click();
  await expect(start).toHaveAttribute("type", "datetime-local");
  await start.fill("2098-03-21T15:15");
  await expiry.fill("2098-03-22T09:45");
  await password.fill("test-qr-protection");
  const values = await save();
  expect(values.startsAt).toBe(await page.evaluate(() => new Date("2098-03-21T15:15").toISOString()));
  expect(values.expiresAt).toBe(await page.evaluate(() => new Date("2098-03-22T09:45").toISOString()));
  await page.reload();
  await edit.click();
  await expect(start).toHaveValue("2098-03-21T15:15");
  await expect(expiry).toHaveValue("2098-03-22T09:45");
  await expect(password).toHaveValue("");
  await expiry.fill("");
  expect(await save()).toEqual({ expiresAt: null });
  await page.reload();
  await edit.click();
  await dialog.getByRole("checkbox", { name: "Gỡ mật khẩu" }).check();
  await start.fill("");
  expect(await save()).toEqual({ startsAt: null, password: null });
});

test("updates UTM and a rule destination without losing multi-value conditions", async ({ page }) => {
  await authenticate(page.context());
  await page.goto(`/workspaces/${workspaceId}/qr/${qrId}`);
  await page.getByTestId("utm-builder").getByLabel(/utm_campaign/).fill("summer sale");
  const updated = page.waitForResponse(res => res.request().method() === "PUT" && res.url().endsWith("/destination"));
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  expect((await updated).ok()).toBe(true);
  const conditions = {
    countries: ["VN", "AR"], languages: ["vi", "es"], devices: ["mobile", "desktop"],
    time: { start: "21:00", end: "07:00", timeZone: "Asia/Ho_Chi_Minh" },
  };
  const rulesUrl = `/api/workspaces/${workspaceId}/qr/${qrId}/rules`;
  const created = await page.request.post(rulesUrl, { data: { destination: "https://example.com/original", conditions } });
  expect(created.ok()).toBe(true);
  await page.reload();
  await expect(page.getByTestId("utm-builder").getByLabel(/utm_campaign/)).toHaveValue("summer sale");
  await page.getByRole("tab", { name: "Redirect rules" }).click();
  await expect(page.getByText(/21:00.*07:00.*Asia\/Ho_Chi_Minh/)).toBeVisible();
  await page.getByRole("button", { name: "Chỉnh sửa rule" }).click();
  await expect(page.getByRole("button", { name: "AR", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByPlaceholder(/Destination URL|URL đích/).fill("https://example.com/changed");
  const saved = page.waitForResponse(res => res.request().method() === "PATCH" && res.url().includes(rulesUrl + "/"));
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  const result = await saved;
  expect(result.ok()).toBe(true);
  expect((await result.json()).rule).toMatchObject({ conditions, destination: "https://example.com/changed" });
  await expect(page.getByText("→ https://example.com/changed")).toBeVisible();
  await page.getByRole("button", { name: "Chỉnh sửa rule" }).click();
  await page.getByLabel("Chọn quốc gia", { exact: true }).selectOption("BR");
  await page.getByLabel("Ngôn ngữ", { exact: true }).fill("vi, es, pt");
  await page.getByLabel("Từ", { exact: true }).fill("20:00");
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(page.getByText(/VN, AR, BR.*vi, es, pt.*20:00.*07:00/)).toBeVisible();
});
