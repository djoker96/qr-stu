import { expect, test } from "@playwright/test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { createWorkspace } from "@qr/workspace";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
let userId = "";
let workspaceId = "";
let editorId = "";
let adminId = "";
let adminSession = "";
let sessionToken = "";

test.skip(!/qr_saas_test(?:\?|$)/.test(databaseUrl), "Requires dedicated test database");

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.insert(schema.users).values({
      email: `team-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date(),
    }).returning();
    userId = user!.id;
    workspaceId = (await createWorkspace(db, "Team", userId)).id;
    await db.insert(schema.subscriptions).values({ workspaceId, planTier: "premium", status: "active" });
    const [editor, admin] = await db.insert(schema.users).values([
      {email: `editor-${Date.now()}@e2e.test`, name:"Ngọc Lan", emailVerifiedAt:new Date()},
      {email: `admin-${Date.now()}@e2e.test`, name:"Hải Anh", emailVerifiedAt:new Date()},
    ]).returning();
    editorId = editor!.id;
    adminId = admin!.id;
    await db.insert(schema.workspaceMembers).values([
      {workspaceId, userId: editorId, role:"editor"},
      {workspaceId, userId: adminId, role:"admin"},
    ]);
    adminSession = (await createSession(db, adminId)).token;
    sessionToken = (await createSession(db, userId)).token;
  } finally {
    await sql.end();
  }
});

test.afterAll(async () => {
  if (!userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    await sql`delete from audit_logs where actor_user_id = ${userId}`;
    await sql`delete from workspaces where id = ${workspaceId}`;
    for (const id of [editorId, adminId, userId].filter(Boolean)) {
      await sql`delete from users where id = ${id}`;
    }
  } finally {
    await sql.end();
  }
});

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([
    { name: "qr_session", value: sessionToken, url: baseURL },
    { name: "NEXT_LOCALE", value: "vi", url: baseURL },
    { name: "qr_analytics_consent_v2", value: "denied", url: baseURL },
  ]);
  await page.goto(`/workspaces/${workspaceId}`);
  await expect(page.getByRole("heading", { name: "Thành viên" })).toBeVisible();
});

test("keyboard invitation recovers from network error, prevents duplicates and supports revocation", async ({page}) => {
  const main = page.getByRole("main");
  const toggle = main.getByRole("button",{name:"Mời thành viên mới"});
  await toggle.press("Enter");
  const email = main.getByRole("textbox",{name:"Email"});
  await expect(email).toBeFocused();
  const address = "tester@example.test";
  await email.fill(address);
  await page.route("**/members", route => route.abort(), {times:1});
  await email.press("Enter");
  await expect(main.getByRole("alert")).toBeVisible();
  await expect(email).toHaveValue(address);
  await email.press("Enter");
  const revoke = main.getByRole("button",{name:/Thu hồi lời mời.*tester/});
  await expect(revoke).toBeVisible();
  await toggle.press("Enter");
  await email.fill(address.toUpperCase());
  await expect(main.getByRole("button",{name:"Mời",exact:true})).toBeDisabled();
  await email.press("Escape");
  await expect(toggle).toBeFocused();
  await revoke.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button",{name:"Huỷ"})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(revoke).toBeFocused();
  await revoke.press("Enter");
  await dialog.getByRole("button",{name:"Thu hồi lời mời"}).press("Enter");
  await expect(revoke).toHaveCount(0);
  const audit = main.getByRole("button",{name:/Lịch sử hoạt động/});
  await audit.press("Enter");
  await expect(audit).toHaveAttribute("aria-expanded","true");
});

test.describe("touch", () => {
  test.use({hasTouch:true, viewport:{width:360,height:780}, contextOptions: { reducedMotion: "reduce" }});
  test("role rollback, transfer warning and admin restrictions", async ({page, context}) => {
    const main = page.getByRole("main");
    const role = main.getByRole("combobox",{name:/Vai trò.*editor-/});
    await page.route("**/members/*", route => route.fulfill({status:403,json:{error:"PrivilegeError"}}), {times:1});
    await role.selectOption("analyst");
    await expect(main.getByRole("alert")).toBeVisible();
    await expect(role).toHaveValue("editor");
    await role.selectOption("analyst");
    await expect(main.getByRole("status")).toContainText("Đã đổi vai trò");
    await expect(role).toHaveValue("analyst");
    await main.getByRole("button",{name:/Chuyển quyền Owner.*editor-/}).tap();
    const dialog = page.getByRole("dialog");
    const submit = dialog.getByRole("button",{name:"Chuyển quyền"});
    await expect(submit).toBeDisabled();
    await dialog.getByRole("checkbox").tap();
    await expect(submit).toBeEnabled();
    expect(await dialog.evaluate(el => el.getAnimations({subtree:true}).length)).toBe(0);
    await dialog.getByRole("button",{name:"Huỷ"}).tap();
    await main.getByRole("button",{name:/Xóa thành viên.*editor-/}).tap();
    await dialog.getByRole("button",{name:"Huỷ"}).tap();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await context.addCookies([{ name:"qr_session", value:adminSession, url:baseURL }]);
    await page.reload();
    await expect(role).toHaveValue("analyst");
    await expect(role.locator('option[value="admin"]')).toHaveCount(0);
    await expect(main.getByRole("button",{name:/Chuyển quyền Owner/})).toHaveCount(0);
  });
});
