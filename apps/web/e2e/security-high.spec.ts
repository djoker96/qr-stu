import { expect, test } from "@playwright/test";
import { readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "@qr/db";
import { createSession, registerUser, type EmailSender } from "@qr/auth";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const enabled = process.env.QRSTU_AUTH_E2E === "1" && /qr_saas_test(?:\?|$)/.test(databaseUrl);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const beforeProofPassword = "Before-mailbox-proof1!";
const newPassword = "Mailbox-owner-password1!";
const addresses: string[] = [];
test.skip(!enabled, "Requires the isolated auth E2E database and local provider preload");

function mailFile(email: string) {
  return join(process.env.QRSTU_TEST_MAIL_DIR!, createHash("sha256").update(email).digest("hex") + ".json");
}

async function mailLink(email: string) {
  let value = "";
  await expect.poll(async () => {
    try {
      const mail = JSON.parse(await readFile(mailFile(email), "utf8"));
      value = mail.text.match(/https?:\/\/\S+/)?.[0] ?? "";
      return Boolean(value);
    } catch { return false; }
  }).toBe(true);
  expect(new URL(value).origin).toBe(new URL(baseURL).origin);
  return value;
}

async function preregister() {
  const email = `high-${crypto.randomUUID()}@e2e.test`;
  addresses.push(email);
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  let verification = "";
  const emailSink: EmailSender = {
    async sendVerification(_to, raw) { verification = raw; },
    async sendWelcome() {}, async sendMagicLink() {}, async sendPasswordReset() {},
  };
  try {
    const result = await registerUser(db, { email, password: beforeProofPassword, captchaToken: "synthetic" }, {
      captcha: { verify: async () => true }, email: emailSink,
    });
    if (!result.ok || !result.createdUserId) throw new Error("Synthetic preregistration failed");
    const session = await createSession(db, result.createdUserId);
    const link = new URL("/verify", baseURL);
    link.searchParams.set("token", verification);
    return { email, session: session.token, verification: link.href };
  } finally { await sql.end(); }
}

test.beforeEach(async ({ page, context }) => {
  await context.addCookies([{ name: "NEXT_LOCALE", value: "vi", url: baseURL }]);
  await page.addInitScript(() => {
    window.turnstile = {
      render: (_container, options) => { setTimeout(() => options.callback("e2e-captcha"), 0); return "fixture-widget"; },
      remove: () => {},
    };
  });
});

test.afterAll(async () => {
  if (!enabled) return;
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    for (const email of addresses) {
      await sql`delete from workspaces where owner_id in (select id from users where email = ${email})`;
      await sql`delete from users where email = ${email}`;
      await rm(mailFile(email), { force: true });
    }
  } finally { await sql.end(); }
});

test("mailbox magic login ends the preregistrant's password and browser session", async ({ browser, page, context }) => {
  const fixture = await preregister();
  const actor = await browser.newContext({ baseURL });
  try {
    await actor.addCookies([{ name: "qr_session", value: fixture.session, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
    const requested = await page.request.post("/api/auth/magic-link/request", {
      headers: { origin: baseURL }, data: { email: fixture.email, captchaToken: "e2e-captcha" },
    });
    expect(requested.status()).toBe(200);
    await page.goto(await mailLink(fixture.email));
    await expect(page).toHaveURL(/\/dashboard$/);
    expect((await context.cookies()).some((cookie) => cookie.name === "qr_session")).toBe(true);
    // Use Chrome's cookie handling for the Secure session on loopback HTTP.
    expect(await page.evaluate(async () => (await fetch("/api/workspaces")).status)).toBe(200);
    expect((await actor.request.get("/api/workspaces")).status()).toBe(401);
    const login = await actor.request.post("/api/auth/login", {
      headers: { origin: baseURL }, data: { email: fixture.email, password: beforeProofPassword },
    });
    expect(login.status()).toBe(401);
  } finally { await actor.close(); }
});

test("cross-browser email verification revokes old access and lets the mailbox owner set a new password", async ({ browser, page, context }) => {
  const fixture = await preregister();
  const actor = await browser.newContext({ baseURL });
  try {
    await actor.addCookies([{ name: "qr_session", value: fixture.session, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
    await page.goto(fixture.verification);
    await expect(page.getByText("Email của bạn đã được xác minh thành công.", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Đặt lại mật khẩu", exact: true })).toBeVisible();
    expect((await context.cookies()).some((cookie) => cookie.name === "qr_session")).toBe(false);
    expect((await actor.request.get("/api/workspaces")).status()).toBe(401);
    await page.getByRole("link", { name: "Đặt lại mật khẩu", exact: true }).click();
    await page.locator("#email").fill(fixture.email);
    await page.getByRole("button", { name: "Gửi liên kết", exact: true }).click();
    await page.goto(await mailLink(fixture.email));
    await page.locator("#pw").fill(newPassword);
    await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã đổi mật khẩu");
    await page.goto("/login");
    await page.locator("#email").fill(fixture.email);
    await page.locator("#pw").fill(newPassword);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const login = await actor.request.post("/api/auth/login", {
      headers: { origin: baseURL }, data: { email: fixture.email, password: beforeProofPassword },
    });
    expect(login.status()).toBe(401);
  } finally { await actor.close(); }
});
