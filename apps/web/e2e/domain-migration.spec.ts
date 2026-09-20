import { test, expect } from "@playwright/test";
import postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";

const site = "https://site.qr.test:4443";
const app = "https://dashboard.qr.test:4443";
const scan = "https://scan.qr.test:4443";
const enabled = process.env.QRSTU_DOMAIN_E2E === "1" && /qr_saas_test(?:\?|$)/.test(process.env.TEST_DATABASE_URL ?? "");
test.skip(!enabled, "Requires domain E2E build and test database");
const userId = crypto.randomUUID();
const workspaceId = crypto.randomUUID();
const qrId = crypto.randomUUID();
const token = randomBytes(32).toString("hex");
test.beforeAll(async () => {
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  await sql`insert into users (id, email, email_verified_at) values (${userId}, ${`domain-${userId}@e2e.test`}, now())`;
  await sql`insert into user_sessions (user_id, token_hash, expires_at) values (${userId}, ${createHash("sha256").update(token).digest("hex")}, now() + interval '1 day')`;
  await sql`insert into workspaces (id, owner_id, name) values (${workspaceId}, ${userId}, 'Domain test')`;
  await sql`insert into workspace_members (workspace_id, user_id, role) values (${workspaceId}, ${userId}, 'owner')`;
  await sql`insert into qr_codes (id, workspace_id, name, type, slug, status, content_type, content) values (${qrId}, ${workspaceId}, 'Domain links', 'dynamic', ${qrId}, 'active', 'links', ${sql.json({ title: "Scan domain content", links: [{ label: "Example", url: "https://example.com" }] })})`;
  await sql`insert into qr_destinations (qr_id, url, is_current) values (${qrId}, ${`${scan}/p/${qrId}`}, true)`;
  await sql.end();
});
test.afterAll(async () => {
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  await sql`delete from workspaces where id = ${workspaceId}`;
  await sql`delete from users where id = ${userId}`;
  await sql.end();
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

test("new visitor reaches localized login and legal pages stay on site", async ({ page }) => {
  await page.goto(`${site}/en/login?next=%2Fsettings`);
  await expect(page).toHaveURL(`${app}/en/login?next=%2Fsettings`);
  await expect(page.locator("#email")).toBeVisible();
  await page.goto(`${app}/en/privacy`);
  await expect(page).toHaveURL(`${site}/en/privacy`);
});
