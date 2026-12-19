import { expect, test, type APIResponse, type BrowserContext } from "@playwright/test";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4000";
const enabled = process.env.QRSTU_AUTH_E2E === "1";
if (enabled) {
  const dbUrl = new URL(databaseUrl);
  const appUrl = new URL(baseURL);
  if (!["127.0.0.1", "localhost"].includes(dbUrl.hostname) || dbUrl.pathname !== "/qr_saas_test"
    || !["127.0.0.1", "localhost"].includes(appUrl.hostname)) {
    throw new Error("PR-M01 E2E requires owned loopback application and qr_saas_test fixtures");
  }
}
test.skip(!enabled, "Requires QRSTU_AUTH_E2E with dedicated local fixtures");
test.describe.configure({ mode: "serial" });

const sql = enabled ? postgres(databaseUrl, { max: 2, onnotice: () => {} }) : null;
const db = sql ? drizzle(sql, { schema }) : null;
const roles = ["owner", "admin", "editor", "analyst", "billing", "other_owner"] as const;
type Role = typeof roles[number];
const users = {} as Record<Role, { id: string; token: string; agent: string }>;
const stamp = crypto.randomUUID();
const qrMarkerA = `M01_PRIVATE_QR_A_${stamp}`;
const qrMarkerB = `M01_PRIVATE_QR_B_${stamp}`;
const scanMarker = `M01_PRIVATE_SCAN_A_${stamp}`;
const invoiceMarker = `M01_PRIVATE_INVOICE_${stamp}`;
let workspaceA = "";
let workspaceB = "";

test.beforeAll(async () => {
  if (!db) throw new Error("Missing test database");
  for (const role of roles) {
    const [user] = await db.insert(schema.users).values({
      email: `m01-${stamp}-${role}@e2e.test`, emailVerifiedAt: new Date(), locale: "vi", timezone: "UTC",
    }).returning();
    const agent = `M01_PERSONAL_SESSION_${role}_${stamp}`;
    const session = await createSession(db, user!.id, { userAgent: agent });
    users[role] = { id: user!.id, token: session.token, agent };
  }
  const [a, b] = await db.insert(schema.workspaces).values([
    { name: `M01 workspace A ${stamp}`, ownerId: users.owner.id },
    { name: `M01 workspace B ${stamp}`, ownerId: users.other_owner.id },
  ]).returning();
  workspaceA = a!.id; workspaceB = b!.id;
  await db.insert(schema.workspaceMembers).values(roles.map((role) => ({
    workspaceId: role === "other_owner" ? workspaceB : workspaceA,
    userId: users[role].id, role: role === "other_owner" ? "owner" as const : role,
  })));
  await db.insert(schema.subscriptions).values([
    { workspaceId: workspaceA, planTier: "pro" }, { workspaceId: workspaceB, planTier: "pro" },
  ]);
  const qrs = await db.insert(schema.qrCodes).values([
    { workspaceId: workspaceA, name: qrMarkerA, type: "dynamic", status: "active", contentType: "url",
      content: { url: "https://example.test/m01" }, slug: `m01-a-${stamp}` },
    { workspaceId: workspaceB, name: qrMarkerB, type: "dynamic", status: "active", contentType: "url",
      content: { url: "https://example.test/m01" }, slug: `m01-b-${stamp}` },
  ]).returning();
  for (const qr of qrs) {
    await db.insert(schema.qrDestinations).values({ qrId: qr.id, url: "https://example.test/m01" });
    await db.insert(schema.qrScanEvents).values({
      qrId: qr.id, messageId: `m01-${qr.id}`, visitorHash: "synthetic-visitor", isBot: false,
      country: "VN", browser: qr.workspaceId === workspaceA ? scanMarker : "test-browser-B",
      device: "desktop", scannedAt: new Date(),
    });
  }
  const [payment] = await db.insert(schema.payments).values({
    workspaceId: workspaceA, gateway: "vnpay", amount: 123000, planTier: "pro", status: "success",
  }).returning();
  await db.insert(schema.invoices).values({
    workspaceId: workspaceA, paymentId: payment!.id, number: invoiceMarker, amount: 123000,
  });
});
test.afterAll(async () => {
  if (!db || !sql) return;
  try {
    const workspaces = [workspaceA, workspaceB].filter(Boolean);
    if (workspaces.length) {
      await db.delete(schema.invoices).where(inArray(schema.invoices.workspaceId, workspaces));
      await db.delete(schema.payments).where(inArray(schema.payments.workspaceId, workspaces));
      await db.delete(schema.workspaces).where(inArray(schema.workspaces.id, workspaces));
    }
    const ids = Object.values(users).map((user) => user.id);
    if (ids.length) await db.delete(schema.users).where(inArray(schema.users.id, ids));
  } finally { await sql.end(); }
});

async function asRole(context: BrowserContext, role: Role) {
  await context.clearCookies();
  await context.addCookies([
    { name: "qr_session", value: users[role].token, url: baseURL, httpOnly: true, sameSite: "Lax" },
    { name: "NEXT_LOCALE", value: "vi", url: baseURL },
  ]);
}
async function redirected(response: APIResponse, target: string) {
  const body = await response.text();
  if ([303, 307, 308].includes(response.status())) {
    expect(new URL(response.headers().location!, baseURL).pathname).toBe(target);
  } else {
    expect(response.status()).toBe(200);
    expect(body).toContain(`NEXT_REDIRECT;replace;${target};`);
  }
  return body;
}
async function getPage(context: BrowserContext, path: string, rsc = false) {
  // Match Next's canonical Flight URL without following authorization redirects.
  const url = rsc ? `${path}${path.includes("?") ? "&" : "?"}_rsc` : path;
  const response = await context.request.get(url, {
    headers: rsc ? { RSC: "1" } : {}, maxRedirects: 0,
  });
  if (response.status() === 200) {
    expect(response.headers()["content-type"]).toContain(rsc ? "text/x-component" : "text/html");
  }
  return response;
}
const exportOptions = (format: string) => ({
  headers: { origin: baseURL }, data: { format, period: "30" },
});

test("billing role cannot read dashboard, QR or analytics through HTML, RSC or exports", async ({ context }) => {
  await asRole(context, "billing");
  for (const rsc of [false, true]) {
    for (const path of ["dashboard", `workspaces/${workspaceA}/qr`, `workspaces/${workspaceA}/analytics`]) {
      const response = await getPage(context, `/${path}`, rsc);
      const body = await redirected(response, path === "dashboard" ? `/workspaces/${workspaceA}/billing` : "/workspaces");
      expect(body).not.toContain(qrMarkerA);
      expect(body).not.toContain(scanMarker);
    }
  }
  const ownBilling = await getPage(context, `/workspaces/${workspaceA}/billing`);
  expect(ownBilling.status()).toBe(200);
  expect(await ownBilling.text()).toContain(invoiceMarker);
  for (const format of ["csv", "excel", "pdf"]) {
    const response = await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions(format));
    expect(response.status()).toBe(403);
    expect(await response.text()).not.toContain(qrMarkerA);
  }
});

for (const role of ["editor", "analyst"] as const) {
  test(`${role} cannot receive invoice data or select billing in desktop/mobile settings`, async ({ context, page }) => {
    await asRole(context, role);
    for (const rsc of [false, true]) {
      const denied = await getPage(context, `/workspaces/${workspaceA}/billing`, rsc);
      expect(await redirected(denied, "/workspaces")).not.toContain(invoiceMarker);
      const response = await getPage(context, `/workspaces/${workspaceA}/settings?tab=billing`, rsc);
      expect(response.status()).toBe(200);
      const body = await response.text();
      expect(body).not.toContain(invoiceMarker);
      expect(body).toContain(users[role].agent);
    }
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/workspaces/${workspaceA}/settings?tab=billing`);
      const panel = page.getByTestId("workspace-settings-panel");
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("button", { name: "Thanh toán", exact: true })).toHaveCount(0);
      const security = panel.getByRole("button", { name: "Tài khoản & Bảo mật", exact: true });
      await security.click();
      await expect(security).toHaveAttribute("aria-current", "page");
      await expect(panel).not.toContainText(invoiceMarker);
    }
  });
}

for (const role of ["owner", "admin"] as const) {
  test(`${role} retains permitted QR, analytics and invoice data`, async ({ context }) => {
    await asRole(context, role);
    const qr = await getPage(context, `/workspaces/${workspaceA}/qr`);
    expect(qr.status()).toBe(200); expect(await qr.text()).toContain(qrMarkerA);
    const analytics = await getPage(context, `/workspaces/${workspaceA}/analytics`, true);
    expect(analytics.status()).toBe(200); expect(await analytics.text()).toContain(scanMarker);
    for (const path of ["billing", "settings?tab=billing"]) {
      const response = await getPage(context, `/workspaces/${workspaceA}/${path}`, true);
      expect(response.status()).toBe(200); expect(await response.text()).toContain(invoiceMarker);
    }
  });
}

test("analytics readers retain exports and a missing subscription feature still denies them", async ({ context }) => {
  for (const role of ["owner", "admin", "editor", "analyst"] as const) {
    await asRole(context, role);
    const response = await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions("csv"));
    expect(response.status()).toBe(200); expect(await response.text()).toContain(qrMarkerA);
  }
  await asRole(context, "owner");
  for (const format of ["excel", "pdf"]) {
    const response = await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions(format));
    expect(response.status()).toBe(200);
    expect((await response.body()).subarray(0, 4).toString("hex")).toBe(format === "pdf" ? "25504446" : "504b0304");
  }
  if (!db) throw new Error("Missing test database");
  await db.update(schema.subscriptions).set({ planTier: "free" }).where(eq(schema.subscriptions.workspaceId, workspaceA));
  try {
    await asRole(context, "analyst");
    const response = await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions("csv"));
    expect(response.status()).toBe(402);
    await asRole(context, "billing");
    const denied = await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions("invalid"));
    expect(denied.status()).toBe(403);
  } finally {
    await db.update(schema.subscriptions).set({ planTier: "pro" }).where(eq(schema.subscriptions.workspaceId, workspaceA));
  }
});

test("the same session loses billing access on the next request after a role change", async ({ context, page }) => {
  if (!db) throw new Error("Missing test database");
  await asRole(context, "admin");
  const path = `/workspaces/${workspaceA}/settings?tab=billing`;
  const membership = and(
    eq(schema.workspaceMembers.workspaceId, workspaceA),
    eq(schema.workspaceMembers.userId, users.admin.id),
  );
  await page.goto(path);
  const panel = page.getByTestId("workspace-settings-panel");
  const billing = panel.getByRole("button", { name: "Thanh toán", exact: true });
  await expect(billing).toHaveAttribute("aria-current", "page");
  await db.update(schema.workspaceMembers).set({ role: "editor" }).where(membership);
  try {
    const flight = await getPage(context, path, true);
    expect(flight.status()).toBe(200);
    const body = await flight.text();
    expect(body).toContain(users.admin.agent);
    expect(body).not.toContain(invoiceMarker);
    await page.reload();
    await expect(panel).toBeVisible();
    await expect(billing).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Workspace", exact: true })).toHaveAttribute("aria-current", "page");
  } finally {
    await db.update(schema.workspaceMembers).set({ role: "admin" }).where(membership);
  }
});

test("an owner of tenant B cannot read or export tenant A data", async ({ context }) => {
  await asRole(context, "other_owner");
  for (const rsc of [false, true]) {
    for (const path of ["qr", "analytics", "billing", "settings?tab=billing"]) {
      const response = await getPage(context, `/workspaces/${workspaceA}/${path}`, rsc);
      const body = await redirected(response, "/workspaces");
      expect(body).not.toContain(qrMarkerA); expect(body).not.toContain(invoiceMarker);
      expect(body).not.toContain(scanMarker);
    }
  }
  for (const format of ["csv", "excel", "pdf"]) {
    expect((await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions(format))).status()).toBe(403);
  }
  const dashboard = await getPage(context, "/dashboard");
  expect(dashboard.status()).toBe(200);
  const body = await dashboard.text();
  expect(body).toContain(qrMarkerB); expect(body).not.toContain(qrMarkerA);
});

test("dashboard offers billing navigation only to roles that can open it", async ({ context, page }) => {
  const main = page.getByRole("main");
  const billingLink = main.locator(`a[href="/workspaces/${workspaceA}/billing"]`);
  for (const role of ["owner", "admin", "editor", "analyst"] as const) {
    await asRole(context, role);
    await page.goto("/dashboard");
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(billingLink).toHaveCount(role === "owner" || role === "admin" ? 1 : 0);
  }
});

test("QR bulk action respects billing permission and plan entitlement", async ({ context, page }) => {
  if (!db) throw new Error("Missing test database");
  const base = `/workspaces/${workspaceA}`;
  const main = page.getByRole("main");
  const bulkLink = main.getByRole("link", { name: "Tạo hàng loạt", exact: true });
  const subscription = eq(schema.subscriptions.workspaceId, workspaceA);

  await asRole(context, "editor");
  await page.goto(`${base}/qr`);
  await expect(bulkLink).toHaveAttribute("href", `${base}/qr/bulk`);
  await bulkLink.click();
  await expect(page).toHaveURL(`${baseURL}${base}/qr/bulk`);

  await db.update(schema.subscriptions).set({ planTier: "free" }).where(subscription);
  try {
    await redirected(await getPage(context, `${base}/qr/bulk`), `${base}/qr`);
    await page.goto(`${base}/qr`);
    await expect(bulkLink).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Tạo hàng loạt", exact: true })).toBeDisabled();
    for (const role of ["owner", "admin"] as const) {
      await asRole(context, role);
      await page.goto(`${base}/qr`);
      if (role === "owner" && process.env.PRO_TRIAL_ENABLED === "true") {
        await expect(main.getByRole("button", { name: /Tạo hàng loạt.*Dùng thử 14 ngày/ })).toBeEnabled();
      } else {
        await expect(bulkLink).toHaveAttribute("href", `${base}/billing`);
      }
    }
  } finally {
    await db.update(schema.subscriptions).set({ planTier: "pro" }).where(subscription);
  }
});

test("anonymous export requests remain unauthorized", async ({ context }) => {
  await context.clearCookies();
  for (const format of ["csv", "excel", "pdf"]) {
    expect((await context.request.post(`/api/workspaces/${workspaceA}/reports/export`, exportOptions(format))).status()).toBe(401);
  }
});
