import { createHmac, randomInt } from "node:crypto";
import { captureAnalytics } from "./ga4-test-helper";
import { test, expect } from "@playwright/test";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const url = process.env.TEST_DATABASE_URL ?? "";
test.skip(!/qr_saas_test(?:\?|$)/.test(url) || process.env.PRO_TRIAL_ENABLED !== "true", "Requires trial-enabled test environment");

test("Free owner explicitly activates Pro, can buy, then returns to Free without losing QR", async ({ page, context, baseURL }) => {
  const sql = postgres(url);
  const db = drizzle(sql, { schema });
  const [u] = await db.insert(schema.users).values({
    email: `${crypto.randomUUID()}@e2e.test`, emailVerifiedAt: new Date(), locale: "vi", country: "VN",
  }).returning();
  const id = u!.id;
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    const ws = await createWorkspace(db, "Trial E2E", id);
    const session = await createSession(db, id);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL! },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL! }]);
    const analytics = await captureAnalytics(page);
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Cho phép", exact: true }).click();
    await expect.poll(() => analytics.hits.some(hit => hit.name === "page_view")).toBe(true);
    const main = page.getByRole("main");
    const offer = main.getByRole("button", { name: "Dùng thử Pro 14 ngày" });
    await expect(main.getByRole("button", { name: /Báo cáo.*Dùng thử 14 ngày/ })).toBeEnabled();
    await expect(offer).toBeVisible();
    await offer.click();
    const dialog = page.getByRole("dialog", { name: /Trải nghiệm Pro/ });
    await expect(dialog).toContainText("không tự động gia hạn");
    await dialog.getByText("Để sau").click();
    expect((await db.query.users.findFirst({ where: eq(schema.users.id, id) }))?.proTrialStartedAt).toBeNull();
    await offer.click();
    await dialog.getByText("Bắt đầu dùng thử miễn phí").click();
    await expect(main.getByText(/Bạn đã kích hoạt Pro/)).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("Còn 14 ngày", { exact: true }).first()).toBeVisible();
    expect(await db.select().from(schema.paymentSessions).where(eq(schema.paymentSessions.workspaceId, ws.id))).toHaveLength(0);
    const bulk = { data: { rows: [{ name: "First", url: "https://example.org/trial" }] } };
    const created = await page.request.post(`/api/workspaces/${ws.id}/qr/bulk-create`, bulk);
    const batch = await created.json();
    expect(batch).toMatchObject({ created: 1, failed: 0 });
    await page.goto(`/workspaces/${ws.id}/billing`);
    await expect(main.getByText(/Hết hạn lúc/)).toContainText(/GMT\+7|UTC\+7/);
    await expect(main.getByRole("button", { name: "Gói hiện tại", exact: true })).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Hạ gói", exact: true })).toHaveCount(0);
    await main.getByRole("button", { name: "Nâng cấp Pro", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Thanh toán gói Pro" })).toContainText("149.000");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/workspaces/${ws.id}/settings?tab=billing`);
    await expect(main.getByText(/Hết hạn lúc/)).toBeVisible();
    const printed = await db.insert(schema.qrCodes).values(Array.from({ length: 3 }, (_, i) => ({
      name: `Printed ${i}`, type: "static" as const, status: "active" as const, workspaceId: ws.id,
    }))).returning();
    await db.update(schema.users).set({ proTrialStartedAt: new Date(Date.now() - 15 * 86400000),
      proTrialEndsAt: new Date(Date.now() - 1) }).where(eq(schema.users.id, id));
    await page.goto("/dashboard");
    await expect(main.getByText(/Dùng thử Pro đã hết hạn/)).toBeVisible();
    await expect.poll(() => analytics.hits.filter(hit => hit.name.startsWith("pro_trial_")).map(hit => hit.name))
      .toEqual(["pro_trial_started", "pro_trial_expired"]);
    await expect(offer).toHaveCount(0);
    await expect(page.getByText("Dùng thử 14 ngày", { exact: true })).toHaveCount(0);
    expect((await page.request.post("/api/account/pro-trial", { data: {} })).status()).toBe(409);
    expect((await page.request.post(`/api/workspaces/${ws.id}/qr/bulk-create`, bulk)).status()).toBe(402);
    expect((await db.select().from(schema.qrCodes).where(eq(schema.qrCodes.workspaceId, ws.id))).map(q => q.status)).toEqual(Array(4).fill("active"));
    const warm = await page.request.get(`/api/internal/qr/${batch.results[0].slug}`, {
      headers: { "x-internal-secret": process.env.INTERNAL_SECRET ?? "e2e-secret" },
    });
    expect(await warm.json()).toMatchObject({ status: "active", destination: bulk.data.rows[0]!.url });
    const path = `/api/workspaces/${ws.id}/qr`;
    const create = async () => (await page.request.post(path, {
      data: { mode: "static", name: "After trial", contentType: "url", content: { url: "https://example.org" } },
    })).status();
    for (const qr of printed.slice(0, 2)) {
      expect(await create()).toBe(402); // 4 and 3 unarchived codes
      expect((await page.request.put(`${path}/${qr.id}/status`, { data: { status: "archived" } })).status()).toBe(200);
    }
    expect((await Promise.all([create(), create()])).sort()).toEqual([200, 402]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, id));
    await db.delete(schema.workspaces).where(eq(schema.workspaces.ownerId, id));
    await db.delete(schema.users).where(eq(schema.users.id, id));
    await sql.end();
  }
});

test("verified SePay payment replaces trial access once and survives the trial deadline", async ({ page, context, baseURL }) => {
  test.skip(process.env.SEPAY_WEBHOOK_SECRET !== "e2e-sepay-only", "Requires synthetic local SePay credentials");
  const sql = postgres(url);
  const db = drizzle(sql, { schema });
  const [user] = await db.insert(schema.users).values({
    email: `${crypto.randomUUID()}@e2e.test`, locale: "vi", country: "VN",
  }).returning();
  const id = user!.id;
  const ws = await createWorkspace(db, "Trial conversion", id);
  const bankId = randomInt(1, 1_000_000_000);
  try {
    const session = await createSession(db, id);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL! }]);
    const analytics = await captureAnalytics(page);
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Cho phép", exact: true }).click();
    await page.getByRole("main").getByRole("link", { name: "Xác minh email để dùng thử Pro" }).click();
    await expect(page.locator("#email-verification form")).toBeVisible();
    await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, id));
    expect((await page.request.post("/api/account/pro-trial", { data: {} })).status()).toBe(200);
    const response = await page.request.post("/api/checkout", {
      data: { workspaceId: ws.id, planTier: "premium", billingCycle: "monthly" },
    });
    const order = await response.json();
    expect(order).toMatchObject({ amount: 229000, creditApplied: 0, gateway: "sepay", currency: "VND" });
    const paidAt = new Date();
    const ts = String(Math.floor(+paidAt / 1000));
    const data = JSON.stringify({
      id: bankId, transferType: "in", accountNumber: "0123456789", transferAmount: order.amount,
      code: order.payContent, transactionDate: paidAt.toISOString(),
    });
    const signature = createHmac("sha256", "e2e-sepay-only").update(`${ts}.${data}`).digest("hex");
    const webhook = (sig: string) => page.request.post("/api/webhooks/sepay", {
      data, headers: { "content-type": "application/json", "x-sepay-timestamp": ts, "x-sepay-signature": "sha256=" + sig },
    });
    expect((await webhook("invalid")).status()).toBe(401);
    expect((await db.query.users.findFirst({ where: eq(schema.users.id, id) }))?.proTrialConvertedAt).toBeNull();
    for (let i = 0; i < 2; i++) expect((await webhook(signature)).status()).toBe(200);
    expect((await db.query.users.findFirst({ where: eq(schema.users.id, id) }))?.proTrialConvertedAt).toEqual(paidAt);
    expect(await db.select().from(schema.invoices).where(eq(schema.invoices.workspaceId, ws.id))).toHaveLength(1);
    const sub = await db.query.subscriptions.findFirst({ where: eq(schema.subscriptions.workspaceId, ws.id) });
    expect(sub?.currentPeriodEnd).toEqual(new Date(+paidAt + 30 * 86400000));
    await db.update(schema.users).set({ proTrialEndsAt: paidAt }).where(eq(schema.users.id, id));
    await page.goto("/dashboard");
    await expect(page.getByText("Premium", { exact: true }).first()).toBeVisible();
    await expect.poll(() => analytics.hits.filter(hit => hit.name === "pro_trial_converted").length).toBe(1);
    await expect(page.getByText(/Dùng thử Pro đã hết hạn/)).toHaveCount(0);
    expect((await page.request.post("/api/account/pro-trial", { data: {} })).status()).toBe(409);
  } finally {
    await db.delete(schema.invoices).where(eq(schema.invoices.workspaceId, ws.id));
    await db.delete(schema.payments).where(eq(schema.payments.workspaceId, ws.id));
    await db.delete(schema.webhookLogs).where(eq(schema.webhookLogs.eventId, `bank-${bankId}`));
    await db.delete(schema.workspaces).where(eq(schema.workspaces.id, ws.id));
    await db.delete(schema.users).where(eq(schema.users.id, id));
    await sql.end();
  }
});

test("a guest Pro draft survives login and waits for verification and explicit activation", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
  const home = page.locator("#tao-qr");
  await home.getByRole("button", { name: "XEM THÊM" }).click();
  await home.getByRole("button", { name: /Wi.Fi.*Dùng thử 14 ngày/ }).click();
  const wifi = home.getByTestId("content-form-wifi");
  await wifi.getByRole("textbox").first().fill("Guest trial");
  await wifi.getByRole("combobox").selectOption("nopass");
  await home.getByRole("button", { name: "Lưu và đăng nhập" }).click();
  await expect(home.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"));

  const sql = postgres(url);
  const db = drizzle(sql, { schema });
  const [user] = await db.insert(schema.users).values({ email: `${crypto.randomUUID()}@e2e.test`, locale: "vi" }).returning();
  const id = user!.id;
  try {
    const ws = await createWorkspace(db, "Guest trial draft", id);
    const session = await createSession(db, id);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL! }]);
    await page.goto(`/workspaces/${ws.id}/qr/new?resumeQr=1`);
    const draft = page.getByRole("status").filter({ hasText: "Tìm thấy bản nháp từ trang chủ" });
    await expect(draft.getByRole("link", { name: "Xác minh email để dùng thử Pro" })).toBeVisible();
    await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, id));
    await page.reload();
    await draft.getByRole("button", { name: "Dùng thử Pro 14 ngày" }).click();
    expect((await db.query.users.findFirst({ where: eq(schema.users.id, id) }))?.proTrialStartedAt).toBeNull();
    await page.getByRole("dialog").getByText("Bắt đầu dùng thử miễn phí").click();
    await page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Mã QR đã được tạo thành công" })).toBeVisible();
    expect(await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.workspaceId, ws.id) }))
      .toMatchObject({ contentType: "wifi", content: { ssid: "Guest trial" } });

    await db.update(schema.users).set({
      proTrialStartedAt: new Date(Date.now() - 15 * 86400000), proTrialEndsAt: new Date(Date.now() - 1),
    }).where(eq(schema.users.id, id));
    await page.evaluate(value => localStorage.setItem("qrstudio:home-wizard:v1", value!), saved);
    await page.goto(`/workspaces/${ws.id}/qr/new?resumeQr=1`);
    await expect(draft.getByRole("link", { name: "Nâng cấp gói" })).toHaveAttribute("href", `/workspaces/${ws.id}/billing`);
    await expect(draft.getByRole("button", { name: /Khôi phục|Dùng thử/ })).toHaveCount(0);
  } finally {
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, id));
    await db.delete(schema.workspaces).where(eq(schema.workspaces.ownerId, id));
    await db.delete(schema.users).where(eq(schema.users.id, id));
    await sql.end();
  }
});

test("Free trial labels unlock the selected Pro feature without losing the user's choice", async ({ page, context, baseURL }) => {
  test.setTimeout(60_000);
  const sql = postgres(url);
  const db = drizzle(sql, { schema });
  const [user] = await db.insert(schema.users).values({
    email: `${crypto.randomUUID()}@e2e.test`, emailVerifiedAt: new Date(), locale: "vi",
  }).returning();
  const id = user!.id;
  const ws = await createWorkspace(db, "Pro features", id);
  const path = `/workspaces/${ws.id}`;
  const main = page.getByRole("main");
  const dialog = page.getByRole("dialog", { name: /Trải nghiệm Pro/ });
  try {
    const session = await createSession(db, id);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL! },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL! }]);
    await page.goto("/");
    await page.getByRole("button", { name: "Từ chối", exact: true }).click();
    const more = page.getByRole("group", { name: "Nội dung liên kết" }).getByRole("button", { name: "XEM THÊM" });
    await more.click();
    await page.getByRole("dialog").getByRole("button", { name: /Wi.Fi.*Dùng thử 14 ngày/ }).click();
    const preview = page.getByTestId("content-form-wifi");
    await expect(preview).toBeVisible();
    await expect(dialog).not.toBeVisible();
    await preview.getByRole("textbox").first().fill("Test preview");
    await preview.getByRole("combobox").selectOption("nopass");
    await page.locator("#tao-qr").getByRole("button", { name: "Tiếp tục" }).click();
    await dialog.getByText("Để sau").click();
    await page.goto("/dashboard");
    await main.getByRole("button", { name: /7 ngày qua/ }).click();
    await page.getByRole("menuitem", { name: /30 ngày qua.*Dùng thử 14 ngày/ }).click();
    await dialog.getByText("Để sau").click();
    await page.goto(path + "/analytics");
    await expect(main.getByRole("button", { name: /CSV.*Dùng thử 14 ngày/ })).toBeEnabled();
    await main.getByRole("button", { name: "Dùng thử 14 ngày", exact: true }).first().click();
    await dialog.getByText("Để sau").click();
    await page.goto(path + "/qr");
    await main.getByRole("button", { name: /Tạo hàng loạt.*Dùng thử 14 ngày/ }).click();
    await dialog.getByText("Để sau").click();
    expect((await db.query.users.findFirst({ where: eq(schema.users.id, id) }))?.proTrialStartedAt).toBeNull();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path + "/qr/new");
    await expect(main.getByText("Dùng thử 14 ngày", { exact: true })).toHaveCount(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await main.getByRole("button", { name: /Wi.Fi.*Dùng thử 14 ngày/ }).click();
    await dialog.getByText("Bắt đầu dùng thử miễn phí").click();
    await expect(page.getByTestId("content-form-wifi")).toBeVisible();
    await page.goto("/");
    await page.locator('#preview-panel-qr [data-qr-renderer][data-status="ready"]').waitFor();
    await more.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await more.click();
    await page.getByRole("dialog").getByRole("button", { name: /Wi.Fi/ }).click();
    const wifi = page.getByTestId("content-form-wifi");
    await wifi.getByRole("textbox").first().fill("Trial network");
    await wifi.getByRole("combobox").selectOption("nopass");
    await page.locator("[data-public-editor]").getByRole("button", { name: "Tiếp tục" }).click();
    await expect(page).toHaveURL(baseURL + "/workspaces?resumeQr=1");
    await main.getByRole("link", { name: /Pro features/ }).click();
    await main.getByRole("button", { name: "Khôi phục" }).click();
    await page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Mã QR đã được tạo thành công" })).toBeVisible();
    const qr = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.workspaceId, ws.id) });
    expect(qr).toMatchObject({ contentType: "wifi", type: "static" });
    await page.goto(path + "/qr/bulk");
    await expect(page).toHaveURL(baseURL + path + "/qr/bulk");
    await page.goto(path + "/analytics");
    await expect(main.getByRole("button", { name: "CSV", exact: true })).toBeEnabled();
    await expect(main.getByText("Dùng thử 14 ngày", { exact: true })).toHaveCount(0);
  } finally {
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, id));
    await db.delete(schema.workspaces).where(eq(schema.workspaces.ownerId, id));
    await db.delete(schema.users).where(eq(schema.users.id, id));
    await sql.end();
  }
});
