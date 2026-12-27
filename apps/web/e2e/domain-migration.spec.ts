import sharp from "sharp";
import jsQR from "jsqr";
import { test, expect } from "@playwright/test";
import postgres from "postgres";
import { captureAnalytics } from "./ga4-test-helper";
import { createHash, randomBytes } from "node:crypto";
import { generateTOTP, hashPassword } from "@qr/auth";
import { createLocalStorage, hashQrPassword, qrAccessCookieName } from "@qr/qr-core";
import { readFile } from "node:fs/promises";

const site = "https://site.qr.test:4443";
const app = "https://dashboard.qr.test:4443";
const scan = "https://scan.qr.test:4443";
const manager = "https://manager.qr.test:4443";
const enabled = process.env.QRSTU_DOMAIN_E2E === "1" && /qr_saas_test(?:\?|$)/.test(process.env.TEST_DATABASE_URL ?? "");
test.skip(!enabled, "Requires domain E2E build and test database");
const userId = crypto.randomUUID();
const workspaceId = crypto.randomUUID();
const qrId = crypto.randomUUID();
const pdfId = crypto.randomUUID();
const linkId = crypto.randomUUID();
const fileId = crypto.randomUUID();
const scanPassword = "QR + mở khóa & test";
const storage = createLocalStorage();
let pdfKey: string;
const token = randomBytes(32).toString("hex");
const managerId = crypto.randomUUID();
const managedUserId = crypto.randomUUID();
const managerEmail = `manager-${managerId}@e2e.test`;
const managerPassword = "manager-e2e-test-password";
const managerTotpSecret = "JBSWY3DPEHPK3PXP";
test.beforeAll(async () => {
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  const passwordHash = await hashPassword(managerPassword);
  await sql`insert into users (id, email, password_hash, email_verified_at, two_factor_enabled, is_admin)
    values (${managerId}, ${managerEmail}, ${passwordHash}, now(), true, true)`;
  await sql`insert into two_factor_secrets (user_id, secret, confirmed_at) values (${managerId}, ${managerTotpSecret}, now() - interval '1 minute')`;
  await sql`insert into users (id, email, email_verified_at) values (${managedUserId}, ${`managed-${managedUserId}@e2e.test`}, now())`;
  await sql`insert into users (id, email, password_hash, email_verified_at) values (${userId}, ${`domain-${userId}@e2e.test`}, ${passwordHash}, now())`;
  await sql`insert into user_sessions (user_id, token_hash, expires_at) values (${userId}, ${createHash("sha256").update(token).digest("hex")}, now() + interval '1 day')`;
  await sql`insert into workspaces (id, owner_id, name) values (${workspaceId}, ${userId}, 'Domain test')`;
  await sql`insert into workspace_members (workspace_id, user_id, role) values (${workspaceId}, ${userId}, 'owner')`;
  await sql`insert into qr_codes (id, workspace_id, name, type, slug, status, content_type, content) values (${qrId}, ${workspaceId}, 'Domain links', 'dynamic', ${qrId}, 'active', 'links', ${sql.json({ title: "Scan domain content", links: [{ label: "Example", url: "https://example.com" }] })})`;
  await sql`insert into qr_destinations (qr_id, url, is_current) values (${qrId}, ${`${scan}/p/${qrId}`}, true)`;
  const { hash, salt } = await hashQrPassword(scanPassword);
  await sql`insert into qr_codes (id, workspace_id, name, type, slug, status, content_type, content, password_hash, password_salt)
    values (${linkId}, ${workspaceId}, 'Protected URL', 'dynamic', ${linkId}, 'active', 'url',
      ${sql.json({ url: site })}, ${hash}, ${salt})`;
  await sql`insert into qr_destinations (qr_id, url, is_current) values (${linkId}, ${site}, true)`;
  const pdf = await storage.upload(workspaceId, await readFile("public/downloads/qr-stu-sample-document.pdf"), "scan.pdf", "application/pdf");
  pdfKey = pdf.storageKey;
  await sql`insert into files (id, workspace_id, original_name, mime_type, size_bytes, storage_key)
    values (${fileId}, ${workspaceId}, ${pdf.originalName}, ${pdf.mimeType}, ${pdf.sizeBytes}, ${pdfKey})`;
  await sql`insert into qr_codes (id, workspace_id, name, type, slug, status, content_type, content, password_hash, password_salt)
    values (${pdfId}, ${workspaceId}, 'Protected PDF', 'dynamic', ${pdfId}, 'active', 'pdf',
      ${sql.json({ title: "Protected PDF", fileId })}, ${hash}, ${salt})`;
  await sql`insert into qr_destinations (qr_id, url, is_current) values (${pdfId}, ${`${scan}/p/${pdfId}`}, true)`;
  await sql.end();
});
test.afterAll(async () => {
  if (pdfKey) await storage.delete(pdfKey);
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  await sql`delete from workspaces where id = ${workspaceId}`;
  await sql`delete from audit_logs where actor_user_id in (${managerId}, ${userId})`;
  await sql`delete from users where id = ${userId}`;
  await sql`delete from users where id = ${managedUserId}`;
  await sql`delete from users where id = ${managerId}`;
  await sql.end();
});

test("manager login requires 2FA, can audit a suspended account, and stays on its host", async ({ page, context }) => {
  const denied = await context.request.get("https://127.0.0.1:4443/api/admin/revenue", {
    headers: { host: "dashboard.qr.test:4443" },
  });
  expect(denied.status()).toBe(404);
  await page.goto(`${app}/admin/users`);
  await expect(page).toHaveURL(`${manager}/login`);
  await page.getByLabel("Email").fill(managerEmail);
  await page.getByLabel("Mật khẩu").fill(managerPassword);
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByLabel("Mã xác thực hai lớp")).toBeVisible();
  await page.getByLabel("Mã xác thực hai lớp").fill(generateTOTP(managerTotpSecret));
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(page).toHaveURL(`${manager}/admin`);
  await page.goto(`${manager}/admin/users?search=managed-${managedUserId}`);
  await expect(page.getByText(`managed-${managedUserId}@e2e.test`)).toBeVisible();
  page.on("dialog", (dialog) => dialog.accept(dialog.type() === "prompt" ? "Tài khoản thử nghiệm" : undefined));
  await page.getByRole("button", { name: "Khóa tài khoản" }).click();
  await expect(page.getByText("suspended")).toBeVisible();
  await page.goto(`${manager}/admin/audit`);
  await expect(page.getByRole("cell", { name: "admin:user:suspend" })).toBeVisible();
  const managerCookies = await context.cookies();
  expect(managerCookies.filter((cookie) => cookie.name.includes("qr_manager_session")).map((cookie) => cookie.domain)).toEqual(["manager.qr.test"]);
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(`${manager}/login`);
  await page.goto(`${manager}/admin/users`);
  await expect(page).toHaveURL(`${manager}/login`);
});

test("existing session and QR draft cross real HTTPS origins, then logout stays logged out", async ({ page, context }) => {
  await context.addCookies([{ name: "qr_session", value: token, url: site, secure: true, httpOnly: true, sameSite: "Lax" }, { name: "NEXT_LOCALE", value: "vi", url: site }]);
  await page.goto(site);
  await page.evaluate(() => localStorage.setItem("qrstudio:home-wizard:v1", JSON.stringify({ version: 1, updatedAt: Date.now(), expiresAt: Date.now() + 86400000, state: { name: "Migrated draft", type: "links", advanced: { password: "must-be-removed" } } })));
  await page.goto(`${app}/api/handoff/start?draft=1&next=${encodeURIComponent("/login?next=/workspaces?resumeQr=1")}`);
  await expect(page).toHaveURL(`${app}/workspaces?resumeQr=1`);
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("qrstudio:home-wizard:v1")!));
  expect(draft.state.name).toBe("Migrated draft");
  expect(draft.state.advanced.password).toBe("");
  const cookies = await context.cookies();
  expect(cookies.filter((cookie) => cookie.name === "qr_session").map((cookie) => cookie.domain)).toEqual(["dashboard.qr.test"]);
  await page.goto(site);
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toBeNull();
  await page.goto(app);
  await expect(page).toHaveURL(`${app}/`);
  expect(await page.evaluate(async () => (await fetch("/api/auth/logout", { method: "POST" })).status)).toBe(200);
  await page.goto(`${app}/settings`);
  await expect(page).toHaveURL(/dashboard\.qr\.test:4443\/login/);
});

test("scan slug reaches hosted content on scan, with assets and no dashboard access", async ({ page }) => {
  await page.goto(`${scan}/${qrId}`);
  await expect(page).toHaveURL(`${scan}/p/${qrId}`);
  await expect(page.getByText("Scan domain content")).toBeVisible();
  expect((await page.goto(`${scan}/pdf-open.js`))?.status()).toBe(200);
  expect((await page.goto(`${scan}/api/auth/login`))?.status()).toBe(404);
  await page.goto(`${site}/p/${qrId}`);
  await expect(page).toHaveURL(`${scan}/p/${qrId}`);
});

test("protected URL checks the submitted password against the origin", async ({ page }) => {
  expect((await page.goto(`${scan}/${linkId}`))?.status()).toBe(401);
  await page.locator('input[name="password"]').fill("wrong");
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText("Mật khẩu không đúng")).toBeVisible();
  await page.locator('input[name="password"]').fill(scanPassword);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(`${site}/`);
});

test("protected PDF unlocks only on the scan host and downloads the original file", async ({ page, context }) => {
  const url = `${scan}/p/${pdfId}`;
  const file = `${scan}/api/public/qr/${pdfId}/files/${fileId}`;
  expect((await page.goto(file))?.status()).toBe(401);
  expect((await page.goto(`${scan}/${pdfId}`))?.status()).toBe(401);
  const submit = async (password: string) => {
    await page.locator('input[name="password"]').fill(password);
    const response = page.waitForResponse(r => r.url() === url && r.request().method() === "POST");
    await page.locator('button[type="submit"]').click();
    return response;
  };
  expect((await submit("wrong")).status()).toBe(401);
  expect((await context.cookies()).some(c => c.name === qrAccessCookieName(pdfId))).toBe(false);
  const response = await submit(scanPassword);
  expect(response.status()).toBe(303);
  expect(response.headers()).toMatchObject({ location: url, "cache-control": "private, no-store" });
  const cookies = (await context.cookies()).filter(c => c.name === qrAccessCookieName(pdfId));
  expect(cookies).toMatchObject([{ domain: "scan.qr.test", httpOnly: true, sameSite: "Lax" }]);
  const open = page.locator("[data-pdf-open]");
  await expect(open).toBeVisible();
  await expect.poll(() => open.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const download = page.waitForEvent("download");
  await open.click();
  const saved = await (await download).path();
  expect(await readFile(saved)).toEqual(await readFile("public/downloads/qr-stu-sample-document.pdf"));
});

test("new visitor reaches localized login and legal pages stay on site", async ({ page }) => {
  await page.goto(`${site}/en/login?next=%2Fsettings`);
  await expect(page).toHaveURL(`${app}/en/login?next=%2Fsettings`);
  await expect(page.locator("#email")).toBeVisible();
  await page.goto(`${app}/en/privacy`);
  await expect(page).toHaveURL(`${site}/en/privacy`);
});


for (const flow of ["login", "register"] as const) {
  test(`personal QR images survive ${flow} across HTTPS origins and stay local until confirmation`, async ({ page, context }) => {
    await context.addCookies([site, app].map(url => ({ name: "NEXT_LOCALE", value: "vi", url })));
    await page.addInitScript(() => {
      window.turnstile = {
        render: (_container, options) => { setTimeout(() => options.callback("e2e-captcha"), 0); return "artwork-test"; },
        remove: () => {},
      };
    });
    await page.route("https://challenges.cloudflare.com/**", route => route.abort());
    const uploads: string[] = [];
    page.on("request", request => {
      if (request.method() === "POST" && request.url().endsWith("/files")) uploads.push(request.url());
    });
    const signup = flow === "register";
    const email = signup ? `art-${crypto.randomUUID()}@e2e.test` : `domain-${userId}@e2e.test`;
    const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
    try {
      await page.goto(site);
      await page.getByRole("button", { name: "Từ chối", exact: true }).click();
      const wizard = page.locator("#tao-qr");
      await wizard.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/artwork");
      const backgrounds = page.locator('[data-design-section="backgrounds"]');
      const logo = page.locator('[data-design-section="logo"]');
      await backgrounds.locator('input[type="file"]').setInputFiles("public/marketing/home/gallery/bamboo.webp");
      await backgrounds.getByRole("slider").fill("63");
      const logoTab = wizard.getByRole("button", { name: "Logo", exact: true });
      // Keep the click clear of the sticky header while the page scrolls from the background slider.
      await logoTab.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
      await logoTab.click();
      await logo.locator('input[type="file"]').setInputFiles("public/social/facebook.svg");
      await logo.getByRole("slider").fill("25");
      await wizard.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
      await wizard.getByRole("link", { name: signup ? "Đăng ký miễn phí" : "Đăng nhập", exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`^${app}/${flow}`));
      await page.locator("#email").fill(email);
      if (signup) {
        await page.locator("#password").fill("Art-password1!");
        await page.locator("#password-confirmation").fill("Art-password1!");
        await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();
      } else {
        await page.locator("#pw").fill(managerPassword);
        await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      }
      await expect(page).toHaveURL(`${app}/workspaces?resumeQr=1`);
      await page.locator('a[href*="/qr/new?resumeQr=1"]').first().click();
      await expect(page.getByTestId("design-step")).toBeVisible();
      await expect(backgrounds.getByRole("slider")).toHaveValue("63");
      await expect(logo.getByRole("slider")).toHaveValue("25");
      await expect(page.locator('[data-qr-background="custom"] image')).toHaveAttribute("opacity", "0.63");
      await expect(page.locator("[data-qr-renderer] svg svg")).toBeAttached();
      await backgrounds.getByRole("slider").fill("71");
      const navigation = page.getByTestId("wizard-navigation");
      await navigation.getByRole("button", { name: "Tiếp tục", exact: true }).click();
      expect(uploads).toHaveLength(0);
      const create = async () => {
        const response = page.waitForResponse(r => r.request().method() === "POST" && /\/api\/workspaces\/[^/]+\/qr$/.test(r.url()));
        await navigation.getByRole("button", { name: "Tạo mã QR", exact: true }).click();
        return response;
      };
      if (!signup) {
        // The existing account already owns three QR codes, its entire free quota.
        const limited = await create();
        expect(limited.status()).toBe(402);
        expect((await limited.json()).error).toBe("QuotaExceededError");
        await expect(page.getByTestId("wizard-errors")).toBeVisible();
        expect(await page.evaluate(() => !!localStorage.getItem("qrstudio:home-wizard:v1"))).toBe(true);
        await sql`insert into subscriptions (workspace_id, plan_tier, status) values (${workspaceId}, 'pro', 'active')`;
      }
      const created = await create();
      expect(created.ok()).toBe(true);
      expect(uploads).toHaveLength(2);
      expect(created.request().postDataJSON()).toMatchObject({
        content: { url: "https://example.com/artwork" },
        design: { logoSize: 0.25, backgroundOpacity: 71, backgroundFileId: expect.any(String), logoFileId: expect.any(String) },
      });
      await expect.poll(() => page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toBeNull();
    } finally {
      if (signup) {
        await sql`delete from audit_logs where actor_user_id in (select id from users where email = ${email})`;
        await sql`delete from workspaces where owner_id in (select id from users where email = ${email})`;
        await sql`delete from users where email = ${email}`;
      }
      await sql.end();
    }
  });
}

test("preserves consent from an acquired visitor through signup and the first saved QR", async ({ page, context }) => {
  const analytics = await captureAnalytics(page);
  const email = `ga4-${crypto.randomUUID()}@e2e.test`;
  await context.addCookies([{ name: "NEXT_LOCALE", value: "vi", url: app }]);
  await page.addInitScript(() => {
    window.turnstile = {
      render: (_container, options) => { setTimeout(() => options.callback("e2e-captcha"), 0); return "ga4-test"; },
      remove: () => {},
    };
  });
  await page.route("https://challenges.cloudflare.com/**", route => route.abort());
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  try {
    await page.goto(`${site}/?token=ga4-only-secret&utm_source=chatgpt.com&utm_medium=referral`, {
      referer: "https://chatgpt.com/private-thread?token=ga4-only-secret",
    });
    await page.getByRole("button", { name: "Cho phép", exact: true }).click();
    await expect.poll(() => analytics.hits.find((hit) => hit.name === "page_view")?.params).toMatchObject({
      page_location: `${site}/`, page_referrer: "https://chatgpt.com/", campaign_source: "chatgpt.com",
    });
    const wizard = page.locator("#tao-qr");
    const navigation = wizard.getByTestId("wizard-navigation");
    const updatePreview = wizard.getByRole("button", { name: "Cập nhật bản xem trước", exact: true });
    await expect(navigation.or(updatePreview)).toBeVisible();
    const stepWizard = await navigation.isVisible();
    const next = navigation.getByRole("button", { name: "Tiếp tục", exact: true });
    if (stepWizard) await next.click();
    await wizard.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/only-in-qr");
    if (stepWizard) {
      await next.click();
      await next.click();
    }
    await wizard.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
    await wizard.getByRole("link", { name: "Đăng ký miễn phí" }).click();
    await expect(page).toHaveURL(new RegExp(`^${app}/register`));
    await expect(page.getByRole("dialog", { name: "Cho phép phân tích truy cập" })).toHaveCount(0);
    expect((await context.cookies()).find((c) => c.name === "qr_analytics_consent_v2")?.domain).toBe(".qr.test");
    await expect.poll(() => analytics.hits.some((hit) => hit.params.page_location === `${app}/register` && hit.params.page_referrer === "")).toBe(true);

    await page.locator("#email").fill(email);
    await page.locator("#password").fill("Ga4-password1!");
    await page.locator("#password-confirmation").fill("Ga4-password1!");
    const signup = page.getByRole("button", { name: "Tạo tài khoản", exact: true });
    await page.route("**/api/auth/register", route => route.fulfill({ status: 503, json: { error: "unavailable" } }), { times: 1 });
    await signup.click();
    await expect(page.getByRole("alert").filter({ has: page.getByRole("link", { name: /xác minh/i }) })).toBeVisible();
    expect(analytics.hits.filter((hit) => hit.name === "sign_up")).toHaveLength(0);
    await signup.click();
    await expect(page).toHaveURL(`${app}/workspaces?resumeQr=1`);
    await expect.poll(() => analytics.hits.filter((hit) => hit.name === "sign_up")).toMatchObject([{ params: { method: "email" } }]);
    await page.reload();
    await page.locator('a[href*="/qr/new?resumeQr=1"]').first().click();
    await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
    const save = page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true });
    await page.route(/\/api\/workspaces\/[^/]+\/qr$/, async route => {
      if (route.request().method() === "POST") await route.fulfill({ status: 503, json: { error: "unavailable" } });
      else await route.continue();
    }, { times: 1 });
    await save.click();
    await expect(page.getByText("Không thể tạo mã QR. Kiểm tra lại nội dung và thử lại.")).toBeVisible();
    expect(analytics.hits.filter((hit) => hit.name === "qr_created")).toHaveLength(0);
    await save.click();
    await expect.poll(() => analytics.hits.filter((hit) => hit.name === "qr_created")).toMatchObject([{
      params: { qr_type: "url", plan_tier: "free", page_location: `${app}/workspaces/:workspace/qr/new` },
    }]);
    await page.reload();
    expect(await page.evaluate(async () => (await fetch("/api/auth/logout", { method: "POST" })).status)).toBe(200);
    await page.goto(`${app}/login`);
    await page.locator("#email").fill(email);
    await page.locator("#pw").fill("Ga4-password1!");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(`${app}/`);
    await expect.poll(() => analytics.hits.filter((hit) => hit.name !== "page_view").map((hit) => hit.name))
      .toEqual(["qr_tool_start", "sign_up", "qr_created"]);
    expect(JSON.stringify(analytics.hits)).not.toMatch(/ga4-only-secret|only-in-qr|private-thread|@e2e\.test/);
    expect(await sql`select q.id from qr_codes q join workspaces w on w.id = q.workspace_id join users u on u.id = w.owner_id where u.email = ${email}`).toHaveLength(1);
    await expect.poll(async () => (await sql`select a.id from audit_logs a join users u on u.id = a.actor_user_id where u.email = ${email} and a.action = 'qr:create'`).length).toBe(1);
  } finally {
    await sql`delete from audit_logs where actor_user_id in (select id from users where email = ${email})`;
    await sql`delete from workspaces where owner_id in (select id from users where email = ${email})`;
    await sql`delete from users where email = ${email}`;
    await sql.end();
  }
});

test("art QR keeps the photo through login, uses the manager key once and reuses the verified image", async ({ page, context }) => {
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  const account = crypto.randomUUID();
  const email = `art-${account}@e2e.test`;
  const password = randomBytes(20).toString("hex");
  const target = "https://example.org/private?campaign=test#url";
  const apiKey = "qr-art-e2e-only";
  let cleanConfig = false;
  try {
    const providers = await sql`select id from qr_art_providers`;
    const [settings] = await sql`select default_provider from qr_art_settings where id = 1`;
    test.skip(providers.length > 0 || settings?.default_provider != null, "Requires an unconfigured test database");
    cleanConfig = true;
    await sql`insert into users (id, email, password_hash, email_verified_at)
      values (${account}, ${email}, ${await hashPassword(password)}, now())`;
    await page.goto(`${manager}/admin/ai`);
    await expect(page).toHaveURL(`${manager}/login`);
    await page.getByLabel("Email").fill(managerEmail);
    await page.getByLabel("Mật khẩu").fill(managerPassword);
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByLabel("Mã xác thực hai lớp").fill(generateTOTP(managerTotpSecret));
    await page.getByRole("button", { name: "Xác nhận" }).click();
    await page.getByRole("link", { name: "Cấu hình AI" }).click();
    const provider = page.locator("section").filter({ has: page.getByRole("heading", { name: "GPT Image" }) });
    await provider.getByLabel("Khóa API").fill(apiKey);
    await provider.getByRole("button", { name: "Kiểm tra kết nối" }).click();
    await expect(provider.getByRole("status")).toContainText("Khóa hợp lệ", { timeout: 16000 });
    await provider.getByLabel("Bật cho website").check();
    await provider.getByRole("button", { name: "Lưu cấu hình" }).click();
    await expect(provider.getByRole("status")).toContainText("Đã lưu");
    await expect(provider.getByLabel("Khóa API")).toHaveValue("");
    expect(await page.evaluate(() => fetch("/api/admin/ai").then((res) => res.text()))).not.toContain(apiKey);

    let posted = 0;
    page.on("request", (r) => { if (r.url() === `${app}/api/qr-art` && r.method() === "POST") posted++; });
    await page.goto(site);
    await page.getByRole("button", { name: "Từ chối", exact: true }).click();
    const url = page.getByTestId("content-form-url").getByRole("textbox");
    await url.fill(target);
    await page.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
    await page.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
    await page.locator('[data-art-editor] input[type="file"]').setInputFiles("public/marketing/home/qr-art/tiger.webp");
    await page.getByRole("slider", { name: "Thu phóng" }).fill("125");
    await page.getByRole("button", { name: "Dùng AI" }).click();
    const loginTab = context.waitForEvent("page");
    await page.getByRole("link", { name: "Đăng nhập để dùng AI" }).click();
    const login = await loginTab;
    await login.locator("#email").fill(email);
    await login.locator("#pw").fill(password);
    await login.locator('form button[type="submit"]').click();
    await expect.poll(async () => (await context.cookies(app)).some((cookie) => cookie.name === "qr_session")).toBe(true);
    await page.bringToFront();
    await expect(page.getByText("Còn 3/3 lượt dùng thử")).toBeVisible();
    await expect(url).toHaveValue(target);
    await expect(page.getByRole("slider", { name: "Thu phóng" })).toHaveValue("125");
    await expect(page.getByLabel("Mô hình AI")).toHaveValue("openai");
    expect(posted).toBe(0);
    await page.getByRole("button", { name: /Tạo mã QR nghệ thuật/ }).click();
    await expect(page.getByText("Mã QR đã được kiểm tra", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Còn 2/3 lượt dùng thử")).toBeVisible();
    await url.fill(target + "2");
    await page.getByRole("slider", { name: "Mức độ hòa trộn" }).fill("70");
    await expect(page.getByText("Mã QR đã được kiểm tra", { exact: true })).toBeVisible({ timeout: 20_000 });
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Tạo & tải mã QR", exact: true }).click();
    const png = await sharp(await readFile(await (await download).path())).ensureAlpha().raw().toBuffer();
    expect(jsQR(new Uint8ClampedArray(png), 1200, 1200)?.data).toBe(target + "2");
    expect(posted).toBe(1);
    expect(await sql`select status from qr_art_jobs where user_id = ${account}`).toMatchObject([{ status: "success" }]);
  } finally {
    if (cleanConfig) {
      await sql`delete from qr_art_providers where id = 'openai'`;
      await sql`update qr_art_settings set default_provider = null where default_provider = 'openai'`;
    }
    await sql`delete from workspaces where owner_id = ${account}`;
    await sql`delete from users where id = ${account}`;
    await sql.end();
  }
});
