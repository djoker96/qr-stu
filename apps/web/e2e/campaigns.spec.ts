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
let sessionToken = "";

test.skip(!/qr_saas_test(?:\?|$)/.test(databaseUrl), "Requires dedicated test database");

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.insert(schema.users).values({
      email: `campaign-${Date.now()}@e2e.test`, locale: "vi", emailVerifiedAt: new Date(),
    }).returning();
    userId = user!.id;
    workspaceId = (await createWorkspace(db, "Campaigns", userId)).id;
    await db.insert(schema.subscriptions).values({ workspaceId, planTier: "premium", status: "active" });
    await db.insert(schema.campaigns).values([
      { workspaceId, name: "Mùa hè", status: "active" },
      { workspaceId, name: "Tết", status: "draft" },
    ]);
    const code = { workspaceId, type: "dynamic", contentType: "url", content: { url: "https://example.com" } } as const;
    await db.insert(schema.qrCodes).values([
      { ...code, name: "Menu trà", status: "active", slug: `tea-${Date.now()}`, tags: ["1"] },
      { ...code, name: "Menu bánh", status: "paused", slug: `cake-${Date.now()}` },
      ...Array.from({ length: 21 }, (_, i) => ({
        ...code, name: `Danh thiếp ${i}`, status: "active" as const, slug: `card-${Date.now()}-${i}`,
      })),
    ]);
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
    await sql`delete from users where id = ${userId}`;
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
  await page.goto(`/workspaces/${workspaceId}/campaigns`);
  await expect(page.getByRole("link", {name:"Mùa hè"})).toBeVisible();
});

test("status and search combine without dropping the list on refresh", async ({page}) => {
  const main = page.getByRole("main");
  await main.getByRole("button", {name:"Nháp"}).click();
  await expect(main.getByRole("link", {name:"Mùa hè"})).toBeHidden();
  await main.getByRole("searchbox").fill("zzzzz");
  await expect(main.getByText("Không có kết quả phù hợp.")).toBeVisible();
  await main.getByRole("button", {name:"Xoá tìm kiếm"}).click();
  await expect(main.getByRole("link", {name:"Tết"})).toBeVisible();
  await main.getByRole("button", {name:"Làm mới"}).click();
  await expect(main.getByRole("button", {name:"Nháp"})).toHaveAttribute("aria-pressed","true");
});

test("report changes keep edit draft, validate custom dates and issue one request", async ({page}) => {
  const main = page.getByRole("main");
  await main.getByRole("link", {name:"Mùa hè"}).click();
  await main.getByRole("button",{name:"Chỉnh sửa"}).click();
  const name = main.getByPlaceholder("Tên chiến dịch *");
  await name.fill("Chưa lưu");
  const calls: string[] = [];
  page.on("request", r => { if (r.url().includes("/report?")) calls.push(r.url()); });
  await main.getByRole("button",{name:"7 ngày",exact:true}).click();
  await expect.poll(()=>calls.length).toBe(1);
  await main.getByRole("button",{name:"Tuỳ chỉnh ngày"}).click();
  await main.getByLabel("Từ ngày").fill("2026-05-02");
  await main.getByLabel("Đến ngày").fill("2026-05-01");
  await main.getByRole("button",{name:"Áp dụng"}).click();
  await expect(main.getByText("Khoảng ngày không hợp lệ")).toBeVisible();
  await main.getByLabel("Đến ngày").fill("2026-05-02");
  await main.getByRole("button",{name:"Áp dụng"}).click();
  await expect.poll(()=>calls.length).toBe(2);
  expect(new URL(calls[1]!).searchParams.get("to")).toBe("2026-05-02T23:59:59.999Z");
  await expect(name).toHaveValue("Chưa lưu");
});

test("keyboard switches tabs and attaches only the chosen matching QR", async ({page}) => {
  const main = page.getByRole("main");
  await main.getByRole("link",{name:"Mùa hè"}).click();
  await main.getByRole("tab",{name:"Báo cáo"}).press("ArrowRight");
  await expect(main.getByRole("tab",{name:"Mã QR"})).toBeFocused();
  const field = main.getByPlaceholder("Nhập ID hoặc tên QR");
  await field.fill("Danh thiếp");
  await main.getByRole("button", { name: "Thêm", exact: true }).click();
  await main.getByRole("button", { name: "Trang sau" }).click();
  await expect(main.getByRole("button", { name: /Danh thiếp/ })).toHaveCount(1);
  await field.fill("Menu");
  await main.getByRole("button",{name:"Thêm",exact:true}).click();
  await main.getByRole("button",{name:/Menu trà/}).click();
  await expect(main.getByRole("link",{name:"Menu trà"})).toBeVisible();
  await expect(main.getByRole("link",{name:"Menu bánh"})).toHaveCount(0);
  await main.getByRole("button",{name:"Tách",exact:true}).click();
  await expect(main.getByRole("link",{name:"Menu trà"})).toHaveCount(0);
});

test.describe("touch", () => {
  test.use({hasTouch:true,viewport:{width:360,height:780},contextOptions: { reducedMotion: "reduce" }});
  test("touch targets, reduced motion and safe confirmation dismissal",async ({page})=>{
    const main=page.getByRole("main");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
    await main.getByRole("link",{name:"Mùa hè"}).tap();
    await main.getByRole("tab",{name:"Mã QR"}).tap();
    await expect(main.getByRole("tabpanel",{name:"Mã QR"})).toBeVisible();
    expect(await main.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a instanceof CSSAnimation))).toHaveLength(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
    const end=main.getByRole("button",{name:"Kết thúc",exact:true});
    await end.tap();
    await expect(page.getByRole("dialog").getByRole("button",{name:"Huỷ"})).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(end).toBeFocused();
  });
});

test("new campaign validates dates, selects multiple QR codes and saves a draft by keyboard", async ({page}) => {
  await page.getByRole("link", {name:"Tạo chiến dịch"}).click();
  const main = page.getByRole("main");
  const draft = main.getByRole("button", {name:"Tạo bản nháp"});
  await draft.press("Enter");
  const name = main.getByLabel("Tên chiến dịch");
  await expect(name).toBeFocused();
  await name.fill("Quà mùa đông");
  await main.getByLabel("Bắt đầu", {exact:true}).fill("2027-01-01");
  const end = main.getByLabel("Kết thúc", {exact:true});
  await end.fill("2027-01-01");
  await draft.press("Enter");
  await expect(end).toBeFocused();
  await main.getByRole("switch").press("Space");
  const open = main.getByRole("button", {name:"Thêm QR"});
  await open.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("searchbox")).toBeFocused();
  await dialog.getByRole("button", {name:"Trang sau"}).press("Enter");
  await expect(dialog.getByText("2 / 2")).toBeVisible();
  await dialog.getByRole("searchbox").fill("Menu");
  for (const label of ["Menu trà", "Menu bánh"]) {
    const row = dialog.getByRole("button", {name:label});
    await row.press("Space");
    await expect(row).toHaveAttribute("aria-pressed", "true");
  }
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await main.getByRole("button", {name:"Thêm thành viên"}).press("Enter");
  await dialog.getByRole("button", {name:/@e2e.test/}).press("Space");
  await page.keyboard.press("Escape");
  const request = page.waitForRequest(r => r.method() === "POST" && r.url().endsWith("/campaigns"));
  await draft.press("Enter");
  const data = (await request).postDataJSON();
  expect(data.attachQrIds).toHaveLength(2);
  expect(data.ownerIds).toEqual([{userId, isLead:true}]);
  expect(data.endDate).toBeUndefined();
  expect(data.status).toBe("draft");
  await expect(main.getByRole("link", {name:"Quà mùa đông"})).toBeVisible();
});

test.describe("new campaign touch", () => {
  test.use({hasTouch:true,viewport:{width:360,height:780},contextOptions: { reducedMotion: "reduce" }});
  test("choosing a goal updates KPI and channel checks stay in place", async ({page}) => {
    await page.getByRole("link", {name:"Tạo chiến dịch"}).tap();
    const main = page.getByRole("main");
    await main.getByRole("button", {name:/Bán hàng/}).tap();
    await expect(main.getByRole("button", {name:"Đơn hàng"})).toHaveAttribute("aria-pressed","true");
    const channel = main.getByRole("button", {name:"Tại quầy"});
    const width = await channel.evaluate(el => el.clientWidth);
    await channel.tap();
    await expect(channel).toHaveAttribute("aria-pressed","true");
    expect(await channel.evaluate(el => [el.clientWidth, el.getAnimations({subtree:true}).length])).toEqual([width,0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
