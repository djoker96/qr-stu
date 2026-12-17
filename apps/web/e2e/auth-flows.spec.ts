import { expect, test, type Page } from "@playwright/test";
import { readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import postgres from "postgres";
import { generateTOTP } from "@qr/auth";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const enabled = process.env.QRSTU_AUTH_E2E === "1" && /qr_saas_test(?:\?|$)/.test(databaseUrl);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const password = "E2e-password1!";
const emails: string[] = [];
test.skip(!enabled, "Run with the test-only auth provider preload and isolated DB");
function address() { const email = `auth-${crypto.randomUUID()}@e2e.test`; emails.push(email); return email; }
function mailFile(email: string) { return join(process.env.QRSTU_TEST_MAIL_DIR!, createHash("sha256").update(email).digest("hex") + ".json"); }
async function emailLink(email: string) {
  let link = "";
  await expect.poll(async () => {
    try { const mail = JSON.parse(await readFile(mailFile(email), "utf8")); link = mail.text.match(/https?:\/\/\S+/)?.[0] ?? ""; return Boolean(link); }
    catch { return false; }
  }).toBe(true);
  return link;
}
async function google(page: Page, email: string, sub = email) {
  const callbackFor = (request: URL) => {
    const callback = new URL(request.searchParams.get("redirect_uri")!);
    callback.searchParams.set("state", request.searchParams.get("state")!);
    callback.searchParams.set("code", "e2e." + Buffer.from(JSON.stringify({ sub, email, email_verified: true, name: "E2E User", nonce: crypto.randomUUID() })).toString("base64url"));
    return callback.href;
  };
  // Run the real initiation handler; replace only the external consent hop.
  await page.route(/\/api\/auth\/oauth\/google(?:\?|$)/, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const authorize = new URL(response.headers().location!);
    await route.fulfill({ response, headers: { ...response.headers(), location: callbackFor(authorize) }, body: "" });
  });
  await page.route("https://accounts.google.com/o/oauth2/v2/auth**", async (route) => {
    await route.fulfill({ status: 302, headers: { location: callbackFor(new URL(route.request().url())) }, body: "" });
  });
}
async function login(page: Page, email: string, pass = password) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#pw").fill(pass);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}
test.beforeEach(async ({ context, page }) => {
  await page.addInitScript(() => {
    window.turnstile = { render: (_container, options) => { setTimeout(() => options.callback("e2e-captcha"), 0); return "test-widget"; }, remove: () => {} };
  });
  await context.addCookies([{ name: "NEXT_LOCALE", value: "vi", url: baseURL }]);
});
test.afterAll(async () => {
  if (!enabled) return;
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    for (const email of emails) {
      await sql`delete from workspaces where owner_id in (select id from users where email = ${email})`;
      await sql`delete from users where email = ${email}`;
      await rm(mailFile(email), { force: true });
    }
  } finally { await sql.end(); }
});

test("email registration, verification, reset and logout work through real application routes", async ({ page, context }) => {
  const email = address();
  await page.goto("/register");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#password-confirmation").fill(password);
  await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Email chưa được xác minh. Bạn có thể tiếp tục sử dụng và xác minh sau.")).toBeVisible();
  const current = (await context.cookies()).find((c) => c.name === "qr_session")!;
  expect(current.httpOnly).toBe(true);
  const verifyLink = await emailLink(email);
  await page.goto(verifyLink);
  await expect(page.getByRole("link", { name: "Về dashboard", exact: true })).toBeVisible();
  const verifiedSession = (await context.cookies()).find((c) => c.name === "qr_session");
  expect(verifiedSession).toBeDefined();
  expect(verifiedSession!.value).not.toBe(current.value);
  await page.getByRole("link", { name: "Về dashboard", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Email chưa được xác minh. Bạn có thể tiếp tục sử dụng và xác minh sau.")).toHaveCount(0);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await context.cookies()).some((c) => c.name === "qr_session")).toBe(false);
  const sql = postgres(databaseUrl, { max: 1 });
  try { expect(await sql`select id from user_sessions where token_hash = ${createHash("sha256").update(current.value).digest("hex")}`).toHaveLength(0); }
  finally { await sql.end(); }
  // Clear only this synthetic address's cooldown in the isolated test Redis DB.
  const { createClient } = await import("redis");
  const redis = createClient({ url: process.env.REDIS_URL });
  await redis.connect();
  try { await redis.del(`rl:email:cooldown:${email}`); } finally { await redis.quit(); }
  await rm(mailFile(email));
  await page.goto("/reset");
  await page.locator("#email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết", exact: true }).click();
  const resetLink = await emailLink(email);
  await page.goto(resetLink);
  await page.locator("#pw").fill("Changed-password1!");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đã đổi mật khẩu");
  await login(page, email, "Changed-password1!");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("Google creates a Free workspace and honors 2FA on returning login", async ({ page, context }) => {
  const email = address();
  await google(page, email);
  await page.goto("/register");
  await page.getByRole("link", { name: "Đăng ký với Google" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const rows = await sql`select w.id from workspaces w join users u on u.id = w.owner_id where u.email = ${email}`;
    expect(rows).toHaveLength(1);
  } finally { await sql.end(); }
  await page.goto("/settings");
  await page.getByRole("button", { name: "Bật 2FA" }).click();
  await expect(page.getByRole("img", { name: "Mã QR thiết lập xác thực hai lớp" })).toHaveAttribute("src", /^data:image\/png;base64,/);
  const secret = await page.locator("#totp-secret").textContent();
  expect(secret).toBeTruthy();
  await page.getByPlaceholder("Mã 6 số").fill(generateTOTP(secret!));
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page.getByText("Đã bật 2FA.")).toBeVisible();
  await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
  await page.goto("/login");
  await page.getByRole("link", { name: "Đăng nhập với Google" }).click();
  await expect(page).toHaveURL(/twoFactor=1/);
  expect((await context.cookies()).some((c) => c.name === "qr_session")).toBe(false);
  const pending = (await context.cookies()).find((c) => c.name === "qr_login_challenge");
  expect(pending?.httpOnly).toBe(true);
  expect(page.url()).not.toContain(pending?.value ?? "never");
  await page.locator("#two-factor-code").fill(generateTOTP(secret!));
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("existing email needs explicit Google linking from Settings", async ({ page }) => {
  const email = address();
  const { hashPassword } = await import("@qr/auth");
  const sql = postgres(databaseUrl, { max: 1 });
  try { await sql`insert into users (email, password_hash, email_verified_at) values (${email}, ${await hashPassword(password)}, now())`; }
  finally { await sql.end(); }
  await google(page, email);
  await page.goto("/login");
  await page.getByRole("link", { name: "Đăng nhập với Google" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Email này" })).toContainText("Cài đặt");
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Liên kết Google", exact: true }).click();
  await expect(page.getByRole("button", { name: "Đã liên kết Google", exact: true })).toBeDisabled();
  await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
  await page.goto("/login");
  await page.getByRole("link", { name: "Đăng nhập với Google" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("invalid OAuth state and cancelled consent show recoverable errors", async ({ page, context }) => {
  await page.goto("/api/auth/oauth/google/callback?state=bad&code=bad");
  await expect(page.getByText("Không đăng nhập được bằng Google. Vui lòng thử lại.", { exact: true })).toBeVisible();
  await page.route(/\/api\/auth\/oauth\/google(?:\?|$)/, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const authorize = new URL(response.headers().location!);
    const callback = new URL(authorize.searchParams.get("redirect_uri")!);
    callback.searchParams.set("state", authorize.searchParams.get("state")!);
    callback.searchParams.set("error", "access_denied");
    await route.fulfill({ response, headers: { ...response.headers(), location: callback.href }, body: "" });
  });
  await page.getByRole("link", { name: "Đăng nhập với Google" }).click();
  await expect(page.getByText("Bạn đã hủy đăng nhập Google.", { exact: true })).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === "qr_session")).toBe(false);
});
