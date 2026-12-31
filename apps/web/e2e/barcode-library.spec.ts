import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext } from "@playwright/test";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { ANALYTICS_CONSENT } from "../lib/ga4";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4100";

test.skip(!/qr_saas_test(?:\?|$)/.test(databaseUrl), "Chỉ chạy trên database qr_saas_test");

/** Mỗi test có workspace riêng; đăng nhập bằng phiên của chủ hoặc của người chỉ xem. */
async function signIn(context: BrowserContext, role: "owner" | "analyst") {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const [owner, viewer] = await db.insert(schema.users).values(["owner", "viewer"].map((name) => ({ emailVerifiedAt: new Date(), email: `barcode-${name}-${stamp}@e2e.test` }))).returning();
    const [workspace] = await db.insert(schema.workspaces).values({ name: "Barcode E2E", ownerId: owner!.id }).returning();
    await db.insert(schema.workspaceMembers).values([
      { workspaceId: workspace!.id, userId: owner!.id, role: "owner" },
      { workspaceId: workspace!.id, userId: viewer!.id, role: "analyst" },
    ]);
    const [barcode] = await db.insert(schema.barcodes).values({ workspaceId: workspace!.id, name: "Thùng 24 hộp", format: "itf-14", value: "15400141288763" }).returning();
    const session = await createSession(db, role === "owner" ? owner!.id : viewer!.id);
    await context.setExtraHTTPHeaders({ "accept-language": "vi" });
    await context.addCookies([
      { name: "qr_session", value: session.token, url: baseURL },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL },
      { name: ANALYTICS_CONSENT, value: "denied", url: baseURL },
    ]);
    return { base: `/workspaces/${workspace!.id}/barcodes`, barcodeId: barcode!.id };
  } finally { await sql.end(); }
}

test("owner creates, edits, finds, duplicates, downloads and deletes a barcode", async ({ page, context }) => {
  test.setTimeout(90_000);
  const { base } = await signIn(context, "owner");
  await page.goto(base);
  await expect(page.getByRole("link", { name: "Mã vạch", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Tạo mã vạch", exact: true }).click();

  await page.getByLabel("GTIN", { exact: true }).fill("400638133393");
  await page.getByRole("button", { name: "Dùng giá trị này", exact: true }).click();
  await page.getByRole("button", { name: "Lưu mã vạch", exact: true }).click();
  await expect(page.getByText("Đặt tên để tìm lại mã này sau.")).toBeVisible();
  await expect(page.getByLabel("Tên mã vạch", { exact: true })).toBeFocused();
  await page.getByLabel("Tên mã vạch", { exact: true }).fill("Trà sen 200g");
  await page.getByRole("button", { name: "Lưu mã vạch", exact: true }).click();
  await expect(page.getByText("Đã lưu mã vạch", { exact: true })).toBeVisible();

  await page.getByLabel("Tên mã vạch", { exact: true }).fill("Trà sen 250g");
  await expect(page.getByText("Đã lưu mã vạch", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  await expect(page.getByText("Đã lưu mã vạch", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Danh sách mã vạch", exact: true }).click();
  await expect(page.getByText("2 mã vạch", { exact: true })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Tìm tên hoặc giá trị", exact: true });
  await search.pressSequentially("sen 250");
  await expect(page.getByText("1 mã vạch", { exact: true })).toBeVisible();
  await expect(search).toBeFocused();

  await page.getByRole("button", { name: "Thao tác với Trà sen 250g" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Tải SVG", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("tra-sen-250g.svg");

  await page.getByRole("button", { name: "Thao tác với Trà sen 250g" }).click();
  await page.getByRole("menuitem", { name: "Nhân bản", exact: true }).click();
  await expect(page.getByLabel("Tên mã vạch", { exact: true })).toHaveValue("Trà sen 250g (bản sao)");
  await expect(page.getByLabel("GTIN", { exact: true })).toHaveValue("4006381333931");

  await page.goto(`${base}?format=ean-13`);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Thao tác với Trà sen 250g" }).click();
  await page.getByRole("menuitem", { name: "Xóa", exact: true }).click();
  await expect(page.getByText("Không có mã vạch nào khớp bộ lọc")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc", exact: true }).click();
  await expect(page.getByRole("link", { name: "Thùng 24 hộp", exact: true })).toBeVisible();
});

test("read-only members can view and download but not change barcodes", async ({ page, context }) => {
  const { base, barcodeId } = await signIn(context, "analyst");
  await page.goto(`${base}/new`);
  await expect(page).toHaveURL(new RegExp(`${base}$`));
  await expect(page.getByRole("link", { name: "Tạo mã vạch", exact: true })).toHaveCount(0);
  await page.goto(`${base}/${barcodeId}`);
  await expect(page.getByLabel("Tên mã vạch", { exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: /^Lưu/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tải mã vạch", exact: true })).toBeEnabled();
});

test("library and editor fit a phone and have no serious accessibility violations", async ({ page, context }) => {
  const { base, barcodeId } = await signIn(context, "owner");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [base, `${base}/${barcodeId}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical").map(({ id, nodes }) => `${id}: ${nodes[0]!.html}`), path).toEqual([]);
  }
});
