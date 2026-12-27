import { expect, test } from "@playwright/test";
import { captureAnalytics } from "./ga4-test-helper";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
test.skip(!/qr_saas_test(?:\?|$)/.test(databaseUrl), "Requires dedicated test database");
let workspaceId = "";
let userId = "";

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(sql, { schema });
    const [user] = await db.insert(schema.users).values({ email: `billing-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date() }).returning();
    userId = user!.id;
    workspaceId = (await createWorkspace(db, "Billing payment E2E", userId)).id;
  } finally { await sql.end(); }
});

test.afterAll(async () => {
  if (!userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    await sql`delete from payments where workspace_id = ${workspaceId}`;
    await sql`delete from workspaces where id = ${workspaceId}`;
    await sql`delete from users where id = ${userId}`;
  } finally { await sql.end(); }
});

test("automatically reconciles, explains errors and opens success dialog only after paid", async ({ page, context }) => {
  const checkoutId = crypto.randomUUID();
  const paymentId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 900000).toISOString();
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(sql, { schema });
    await db.update(schema.users).set({ country: "VN" }).where(eq(schema.users.id, userId));
    await db.insert(schema.paymentSessions).values({
      id: checkoutId, workspaceId, gateway: "sepay", planTier: "pro", billingCycle: "monthly",
      amount: 149000, payContent: `QR${"A".repeat(30)}`, expiresAt: new Date(expiresAt),
    });
    const session = await createSession(db, userId);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }, { name: "NEXT_LOCALE", value: "vi", url: baseURL }]);
  } finally { await sql.end(); }
  const analytics = await captureAnalytics(page);
  let reconciliationCalls = 0;
  await page.route("**/api/checkout", route => route.fulfill({ json: {
    sessionId: checkoutId, planTier: "pro", billingCycle: "monthly", gateway: "sepay", amount: 149000, currency: "VND",
    payContent: `QR${"A".repeat(30)}`, checkoutType: "qr", expiresAt,
  } }));
  await page.route("**/api/checkout-status**", route => {
    if (route.request().method() === "POST") {
      reconciliationCalls++;
      return route.fulfill({ status: 503, json: { status: "unknown", error: "reconciliation_unavailable" } });
    }
    return route.continue();
  });
  await page.goto(`/workspaces/${workspaceId}/billing`);
  await page.getByRole("button", { name: "Cho phép", exact: true }).click();
  await expect.poll(() => analytics.hits.map((hit) => hit.name)).toEqual(["page_view"]);
  await page.getByRole("button", { name: "Nâng lên", exact: true }).first().click();
  await expect(page.getByRole("dialog", { name: "Thanh toán gói Pro" })).toBeVisible();
  const continueButton = page.getByRole("button", { name: "Tiếp tục thanh toán", exact: true });
  await expect(continueButton).toBeFocused();
  await page.route("**/api/checkout", route => route.fulfill({ status: 503, json: { error: "gateway_not_configured" } }), { times: 1 });
  await continueButton.click();
  await expect(page.getByText("Phương thức thanh toán chưa được cấu hình.")).toBeVisible();
  expect(analytics.hits.filter((hit) => hit.name === "begin_checkout")).toHaveLength(0);
  await continueButton.click();
  await expect.poll(() => analytics.hits.filter((hit) => hit.name === "begin_checkout")).toMatchObject([
    { params: { value: 149000, currency: "VND", plan_tier: "pro", billing_cycle: "monthly" } },
  ]);
  expect(analytics.hits.filter((hit) => hit.name === "purchase")).toHaveLength(0);
  await expect(page.getByRole("alert").filter({ hasText: "Hệ thống chưa thể xác nhận thanh toán" })).toBeVisible();
  await expect(page.getByRole("link", { name: "contact@qr-stu.com" })).toBeVisible();
  expect(reconciliationCalls).toBe(1);
  await expect(page.getByRole("button", { name: "Tôi đã chuyển khoản" })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Hoàn tất thanh toán" })).toBeVisible();
  const settlement = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(settlement, { schema });
    await db.transaction(async (tx) => {
      await tx.insert(schema.payments).values({
        id: paymentId, sessionId: checkoutId, workspaceId, gateway: "sepay", currency: "VND",
        amount: 149000, planTier: "pro", billingCycle: "monthly", status: "success",
      });
      await tx.update(schema.paymentSessions).set({ status: "paid" }).where(eq(schema.paymentSessions.id, checkoutId));
    });
  } finally { await settlement.end(); }
  await expect(page.getByRole("dialog", { name: "Chúc mừng! Thanh toán thành công." })).toBeVisible({ timeout: 10000 });
  await page.getByRole("dialog").getByRole("button", { name: "Đóng" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(() => analytics.hits.filter((hit) => hit.name === "purchase")).toMatchObject([
    { params: { transaction_id: paymentId, value: 149000, currency: "VND" } },
  ]);
  await page.reload();
  await expect.poll(() => analytics.hits.filter((hit) => hit.name === "page_view")).toHaveLength(2);
  expect(analytics.hits.filter((hit) => hit.name === "purchase")).toHaveLength(1);
});

test("requires billing country before creating a checkout session", async ({ page, context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(sql, { schema });
    await db.update(schema.users).set({ country: null }).where(eq(schema.users.id, userId));
    const session = await createSession(db, userId);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }]);
  } finally { await sql.end(); }

  let checkoutCalls = 0;
  await page.route("**/api/checkout", async (route) => {
    checkoutCalls++;
    await route.fulfill({ json: { error: "unexpected" }, status: 500 });
  });
  await page.goto(`/workspaces/${workspaceId}/billing`);
  await page.getByRole("button", { name: "Nâng lên", exact: true }).first().click();
  await page.getByRole("button", { name: "Tiếp tục thanh toán", exact: true }).click();

  await expect(page.getByRole("dialog", { name: "Cài đặt quốc gia thanh toán" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Nâng lên", exact: true }).first().click();
  await page.getByRole("button", { name: "Tiếp tục thanh toán", exact: true }).click();
  const settingsButton = page.getByRole("button", { name: "Đến cài đặt thanh toán" });
  await expect(settingsButton).toBeFocused();
  expect(checkoutCalls).toBe(0);
  await settingsButton.click();
  await expect(page).toHaveURL(`/workspaces/${workspaceId}/settings?tab=billing`);
});

test("opens Paddle automatically for a saved international country", async ({ page, context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(sql, { schema });
    await db.update(schema.users).set({ country: "US" }).where(eq(schema.users.id, userId));
    const session = await createSession(db, userId);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }]);
  } finally { await sql.end(); }

  await page.addInitScript(() => {
    window.Paddle = {
      Environment: { set: () => undefined },
      Initialize: () => undefined,
      Checkout: {
        open: ({ transactionId }) => {
          (window as Window & { __openedPaddle?: string }).__openedPaddle = transactionId;
        },
      },
    };
  });
  await page.route("**/api/checkout", route => route.fulfill({ json: {
    sessionId: "paddle-session",
    gateway: "paddle",
    amount: 19,
    currency: "USD",
    payContent: "",
    checkoutType: "paddle",
    gatewayOrderId: "txn_test",
    providerTransactionId: "txn_test",
    expiresAt: new Date(Date.now() + 900000).toISOString(),
  } }));
  await page.route("**/api/checkout-status**", route =>
    route.fulfill({ json: { status: "pending" } }),
  );

  await page.goto(`/workspaces/${workspaceId}/billing`);
  await page.getByRole("button", { name: "Nâng lên", exact: true }).first().click();
  await page.getByRole("button", { name: "Tiếp tục thanh toán", exact: true }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __openedPaddle?: string }).__openedPaddle,
  )).toBe("txn_test");
});

test("offers annual billing for the current monthly plan and keeps renewal monthly", async ({ page, context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(sql, { schema });
    await db.update(schema.users).set({ country: "VN" }).where(eq(schema.users.id, userId));
    await db.delete(schema.subscriptions).where(eq(schema.subscriptions.workspaceId, workspaceId));
    await db.insert(schema.subscriptions).values({
      workspaceId,
      planTier: "premium",
      billingCycle: "monthly",
      currency: "VND",
      paymentProvider: "sepay",
      status: "active",
      currentPeriodEnd: new Date("2027-01-17T00:00:00Z"),
    });
    const session = await createSession(db, userId);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }, { name: "NEXT_LOCALE", value: "vi", url: baseURL }]);
  } finally { await sql.end(); }

  const requestedCycles: string[] = [];
  await page.route(`**/api/workspaces/${workspaceId}/billing/change-plan`, async route => {
    const request = route.request().postDataJSON() as { billingCycle: string };
    requestedCycles.push(request.billingCycle);
    const yearly = request.billingCycle === "yearly";
    await route.fulfill({ json: {
      type: "payment_required",
      operation: yearly ? "change" : "renewal",
      tier: "premium",
      billingCycle: request.billingCycle,
      currency: "VND",
      originalAmount: yearly ? 1_908_000 : 229_000,
      creditApplied: yearly ? 53_433 : 0,
      amountDue: yearly ? 1_854_567 : 229_000,
      totalAmount: yearly ? 1_854_567 : 229_000,
      taxAmount: 0,
      daysLeft: 7,
      periodDays: yearly ? 365 : 30,
      periodStart: "2027-01-10T00:00:00Z",
      periodEnd: yearly ? "2028-01-10T00:00:00Z" : "2027-02-16T00:00:00Z",
    } });
  });

  await page.goto(`/workspaces/${workspaceId}/billing`);
  const monthly = page.getByRole("button", {name: "Hàng tháng", exact:true});
  const yearly = page.getByRole("button", {name: "Hàng năm"});
  await monthly.press("ArrowRight");
  await expect(yearly).toBeFocused();
  await expect(yearly).toHaveAttribute("aria-pressed", "true");
  const downgrade = page.getByRole("button", {name:"Hạ gói", exact:true});
  await downgrade.press("Enter");
  await expect(page.getByRole("dialog").getByRole("button", {name:"Huỷ"})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(downgrade).toBeFocused();
  expect(requestedCycles).toEqual([]);
  await page.getByRole("button", { name: "Chuyển sang thanh toán năm" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Thanh toán gói Premium" });
  await expect(dialog).toContainText("1.908.000đ");
  await expect(dialog).toContainText("159.000đ");
  await expect(dialog).toContainText("Tiết kiệm 31%");
  await expect(dialog).toContainText("53.433đ");
  await expect(dialog).toContainText("1.854.567đ");
  await expect(dialog).toContainText("10/01/2028");
  await page.route("**/api/checkout", route => route.fulfill({status:503,json:{error:"gateway_not_configured"}}));
  await dialog.getByRole("button", {name:"Tiếp tục thanh toán"}).click();
  await expect(dialog.getByRole("alert")).toContainText("chưa được cấu hình");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Gia hạn qua SePay" }).first().click();
  expect(requestedCycles.at(-1)).toBe("monthly");
  await page.keyboard.press("Escape");

  await page.goto(`/workspaces/${workspaceId}/settings?tab=billing`);
  await page.getByRole("button", { name: "Hàng năm" }).click();
  await expect(page.getByRole("button", { name: "Chuyển sang thanh toán năm" }).first()).toBeVisible();
});

test.describe("billing touch", () => {
  test.use({hasTouch:true, contextOptions: { reducedMotion: "reduce" }, viewport:{width:360,height:780}});
  test("changes cycle without motion or overflow and disables empty downloads", async ({page,context}) => {
    const sql = postgres(databaseUrl, { max: 1 });
    try {
      const db = drizzle(sql, {schema});
      const session = await createSession(db, userId);
      await context.addCookies([
        {name:"qr_session",value:session.token,url:baseURL},
        {name:"qr_analytics_consent_v2",value:"denied",url:baseURL},
        {name:"NEXT_LOCALE",value:"vi",url:baseURL},
      ]);
    } finally { await sql.end(); }
    await page.goto(`/workspaces/${workspaceId}/billing`);
    const annual = page.getByRole("button",{name:"Hàng năm"});
    await annual.tap();
    await expect(annual).toHaveAttribute("aria-pressed","true");
    expect(await annual.evaluate(el => el.parentElement!.getAnimations({subtree:true}).length)).toBe(0);
    await expect(page.getByRole("button",{name:"Tải tất cả"})).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
