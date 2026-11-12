import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { getStorage } from "@qr/qr-core";
import { dashboardText } from "../lib/dashboard-copy";
import vi from "../messages/vi.json" with { type: "json" };
import en from "../messages/en.json" with { type: "json" };
import { BUSINESS_QR_GUIDES } from "../lib/business-qr-guides";
import { CHANNEL_DOCUMENT_GUIDES } from "../lib/channel-document-guides";
import { QR_BLOG_CONTENT } from "../lib/qr-blog-content";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000";
const database = databaseUrl ? new URL(databaseUrl) : null;
const safeDatabase = database?.pathname === "/qr_saas_test" && ["localhost", "127.0.0.1"].includes(database.hostname);
test.skip(process.env.CAPTURE_MARKETING_ASSETS !== "1" || !safeDatabase, "Opt-in asset capture requires the local qr_saas_test database");
test.describe.configure({ mode: "serial" });

const assetDir = fileURLToPath(new URL("../public/marketing/guides/", import.meta.url));
const blogAssetDir = fileURLToPath(new URL("../public/marketing/blog/", import.meta.url));
const selectedSlugs = process.env.MARKETING_ASSET_SLUGS?.split(",");
const selectedLocales = process.env.MARKETING_ASSET_LOCALES?.split(",");
const cases = [
  ["qr-studio-getting-started", "url", "qrTypeUrlLabel"],
  ["qr-code-with-logo", "url", "qrTypeUrlLabel"],
  ["qr-code-campaign-utm", "url", "qrTypeUrlLabel"],
  ["qr-code-link-page", "links", "qrTypeLinksLabel"],
  ["qr-code-business-card", "bio", "qrTypeBioLabel"],
  ["qr-code-menu-setup", "menu", "qrTypeMenuLabel"],
  ["qr-code-image-gallery", "gallery", "qrTypeGalleryLabel"],
  ["qr-code-coupon", "coupon", "qrTypeCouponLabel"],
  ["qr-code-app-download", "app", "qrTypeAppLabel"],
  ["qr-code-product-packaging", "url", "qrTypeUrlLabel"],
  ["qr-code-event-registration", "url", "qrTypeUrlLabel"],
  ["wifi-qr-code", "wifi", "qrTypeWifiLabel"],
  ["google-drive-qr-code", "url", "qrTypeUrlLabel"],
  ["google-forms-qr-code", "url", "qrTypeUrlLabel"],
  ["google-review-qr-code", "url", "qrTypeUrlLabel"],
  ["zalo-oa-qr-code", "url", "qrTypeUrlLabel"],
  ["google-maps-location-qr-code", "url", "qrTypeUrlLabel"],
  ["password-protected-qr-code", "url", "qrTypeUrlLabel"],
  ["youtube-video-qr-code", "url", "qrTypeUrlLabel"],
  ["facebook-page-qr-code", "url", "qrTypeUrlLabel"],
  ["office-document-qr-code", "url", "qrTypeUrlLabel"],
  ["qr-code-png-vs-svg", "url", "qrTypeUrlLabel"],
  ["how-to-create-a-qr-code", "url", "qrTypeUrlLabel"],
  ["qr-code-creation-mistakes", "url", "qrTypeUrlLabel"],
  ["create-pdf-qr-code", "pdf", "qrTypePdfLabel"],
  ["wedding-invitation-qr-code", "url", "qrTypeUrlLabel"],
  ["qr-code-color-contrast", "url", "qrTypeUrlLabel"],
  ["print-qr-code", "url", "qrTypeUrlLabel"],
] as const;
let workspaceId = "";
let userId = "";

async function pngFromSvg(page: Page, svg: string): Promise<Buffer> {
  const base64 = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(source)}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, svg);
  return Buffer.from(base64, "base64");
}

test("verify Free Website and PDF saving and PNG downloads", async ({ page, context }) => {
  test.skip(process.env.VERIFY_BLOG_FREE !== "1", "Opt-in product verification for the blog release");
  test.setTimeout(120_000);
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  let freeUserId = "";
  let freeWorkspaceId = "";
  try {
    const [user] = await db.insert(schema.users).values({ email: `qr-blog-free-${Date.now()}@e2e.test`, name: "Demo Free Editor", emailVerifiedAt: new Date() }).returning();
    freeUserId = user!.id;
    const [workspace] = await db.insert(schema.workspaces).values({ name: "QR STUDIO Free Demo", ownerId: freeUserId }).returning();
    freeWorkspaceId = workspace!.id;
    await db.insert(schema.workspaceMembers).values({ workspaceId: freeWorkspaceId, userId: freeUserId, role: "owner" });
    await db.insert(schema.subscriptions).values({ workspaceId: freeWorkspaceId, planTier: "free" });
    const session = await createSession(db, freeUserId);
    await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }, { name: "NEXT_LOCALE", value: "en", url: baseURL }]);
    for (const type of ["url", "pdf"] as const) {
      await page.goto(`/workspaces/${freeWorkspaceId}/qr/new`);
      const types = page.locator('[role="group"][aria-labelledby="qr-type-heading"]');
      await types.getByRole("button", { name: type === "url" ? /^Website/ : /^PDF/ }).click();
      const next = () => page.getByTestId("wizard-navigation").getByRole("button", { name: en.App.wizardContinue, exact: true }).click();
      await next();
      const form = page.getByTestId(`content-form-${type}`);
      if (type === "url") await form.locator("input").first().fill("https://example.com/free-demo");
      else {
        await form.getByLabel("PDF title", { exact: false }).fill("Free demo document");
        const upload = page.waitForResponse((response) => response.url().endsWith(`/api/workspaces/${freeWorkspaceId}/files`) && response.request().method() === "POST");
        await form.locator('input[type="file"][accept*="pdf"]').setInputFiles(fileURLToPath(new URL("../public/downloads/qr-stu-sample-document.pdf", import.meta.url)));
        expect((await upload).ok()).toBe(true);
      }
      await next();
      await next();
      await page.getByTestId("confirm-step").locator("input").first().fill(`Free demo ${type}`);
      const saved = page.waitForResponse((response) => response.url().endsWith(`/api/workspaces/${freeWorkspaceId}/qr`) && response.request().method() === "POST");
      await page.getByTestId("wizard-navigation").getByRole("button", { name: en.App.wizardCreate, exact: true }).click();
      expect((await saved).ok()).toBe(true);
      await expect(page.getByTestId("created-qr-success")).toBeVisible();
      const exports = page.getByTestId("qr-created-modal").getByTestId("qr-export-section");
      await exports.getByRole("button", { name: "512×512", exact: true }).click();
      const download = page.waitForEvent("download");
      await exports.getByRole("button", { name: "PNG", exact: true }).click();
      const stream = await (await download).createReadStream();
      if (!stream) throw new Error("Free PNG download has no readable data");
      const chunks: Buffer[] = [];
      for await (const chunk of stream) chunks.push(Buffer.from(chunk));
      const bytes = Buffer.concat(chunks);
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(bytes.readUInt32BE(16)).toBe(512);
      expect(bytes.readUInt32BE(20)).toBe(512);
      await expect(exports.getByRole("button", { name: /^SVG/ })).toHaveAttribute("aria-disabled", "true");
    }
  } finally {
    if (freeWorkspaceId) {
      const files = await db.query.files.findMany({ where: eq(schema.files.workspaceId, freeWorkspaceId) });
      for (const file of files) await getStorage().delete(file.storageKey);
      await db.delete(schema.workspaces).where(eq(schema.workspaces.id, freeWorkspaceId));
    }
    if (freeUserId) {
      await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, freeUserId));
      await db.delete(schema.users).where(eq(schema.users.id, freeUserId));
    }
    await sql.end();
  }
});

test.beforeAll(async () => {
  await mkdir(assetDir, { recursive: true });
  await mkdir(blogAssetDir, { recursive: true });
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const [user] = await db.insert(schema.users).values({ email: `qr-studio-guides-${Date.now()}@e2e.test`, name: "Demo Editor", emailVerifiedAt: new Date() }).returning();
    userId = user!.id;
    const [workspace] = await db.insert(schema.workspaces).values({ name: "QR STUDIO Demo", ownerId: userId }).returning();
    workspaceId = workspace!.id;
    await db.insert(schema.workspaceMembers).values({ workspaceId, userId, role: "owner" });
    await db.insert(schema.subscriptions).values({ workspaceId, planTier: "pro" });
  } finally { await sql.end(); }
});

test.afterAll(async () => {
  if (!userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    if (workspaceId) {
      const files = await db.query.files.findMany({ where: eq(schema.files.workspaceId, workspaceId) });
      for (const file of files) await getStorage().delete(file.storageKey);
      await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId));
    }
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, userId));
    await db.delete(schema.users).where(eq(schema.users.id, userId));
  } finally { await sql.end(); }
});

for (const [slug, type, typeKey] of cases) {
  if (selectedSlugs && !selectedSlugs.includes(slug)) continue;
  for (const locale of ["vi", "en"] as const) {
    if (selectedLocales && !selectedLocales.includes(locale)) continue;
    const outputDir = QR_BLOG_CONTENT[`/blog/${slug}`] ? blogAssetDir : assetDir;
    const exportCapture = slug === "qr-code-png-vs-svg" || slug === "print-qr-code";
    const guide = { ...BUSINESS_QR_GUIDES, ...CHANNEL_DOCUMENT_GUIDES }[`/guides/${slug}`];
    if (guide && !guide[locale]) continue;
    test(`capture ${slug} ${locale} and save its real QR content`, async ({ page, context }) => {
      test.setTimeout(120_000);
      page.setDefaultTimeout(15_000);
      const copy = (locale === "vi" ? vi : en).App;
      const tx = (label: string, variables?: Record<string, string | number>) => dashboardText(locale, label, variables);
      const sql = postgres(databaseUrl, { max: 1 });
      try {
        const session = await createSession(drizzle(sql, { schema }), userId);
        await context.addCookies([{ name: "qr_session", value: session.token, url: baseURL }, { name: "NEXT_LOCALE", value: locale, url: baseURL }]);
      } finally { await sql.end(); }
      await page.setViewportSize({ width: 1440, height: 960 });
      await page.goto(`/workspaces/${workspaceId}/qr/new`);
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      const types = page.locator('[role="group"][aria-labelledby="qr-type-heading"]');
      await types.getByRole("button", { name: new RegExp(`^${copy[typeKey]}`) }).click();
      const next = () => page.getByTestId("wizard-navigation").getByRole("button", { name: copy.wizardContinue, exact: true }).click();
      await next();
      const form = page.getByTestId(`content-form-${type}`);
      const fill = async (label: string, value: string) => {
        const name = tx(label).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        await form.getByRole("textbox", { name: new RegExp(`^${name}\\s*\\*?$`) }).fill(value);
      };
      if (type === "url") {
        const path = slug === "qr-code-product-packaging" ? "huong-dan-san-pham" : slug === "qr-code-event-registration" ? "dang-ky-workshop" : "chien-dich";
        const demoUrls: Record<string, string> = {
          "google-drive-qr-code": "https://drive.google.com/drive/folders/DEMO_FOLDER",
          "google-forms-qr-code": "https://docs.google.com/forms/d/e/DEMO_FORM/viewform",
          "google-review-qr-code": "https://search.google.com/local/writereview?placeid=DEMO_PLACE_ID",
          "zalo-oa-qr-code": "https://zalo.me/DEMO_OA_ID",
          "google-maps-location-qr-code": "https://www.google.com/maps/search/?api=1&query=Hanoi%20Opera%20House",
          "password-protected-qr-code": "https://qr-stu.com/downloads/qr-stu-sample-document.pdf",
          "youtube-video-qr-code": "https://www.youtube.com/watch?v=DEMO_VIDEO&t=90",
          "facebook-page-qr-code": "https://www.facebook.com/DEMO_SHOP_PAGE",
          "office-document-qr-code": "https://onedrive.live.com/?id=DEMO_DOCUMENT",
          "qr-code-png-vs-svg": "https://example.com/demo-qr-export",
        };
        await form.getByRole("textbox", { name: "URL", exact: true }).fill(demoUrls[slug] ?? `https://example.com/${path}`);
        if (slug === "qr-code-campaign-utm" || slug === "qr-code-event-registration") {
          const builder = page.getByTestId("utm-builder");
          await builder.locator("summary").click();
          for (const [key, value] of [["utm_source", "entrance_poster"], ["utm_medium", "qr"], ["utm_campaign", "shop_launch"], ["utm_content", "design_a"]])
            await builder.locator(`input[id$="-${key}"]`).fill(value!);
          expect(new URL(await form.getByRole("textbox", { name: "URL", exact: true }).inputValue()).searchParams.get("utm_source")).toBe("entrance_poster");
        }
      } else if (type === "pdf") {
        await fill("Tiêu đề PDF", locale === "vi" ? "Catalogue Demo Shop" : "Demo Shop catalogue");
        await fill("Mô tả ngắn", locale === "vi" ? "Tài liệu minh họa, không phải bảng giá thật" : "Demo document, not an actual price list");
        const upload = page.waitForResponse((response) => response.url().endsWith(`/api/workspaces/${workspaceId}/files`) && response.request().method() === "POST");
        await form.locator('input[type="file"][accept*="pdf"]').setInputFiles(fileURLToPath(new URL("../public/downloads/qr-stu-sample-document.pdf", import.meta.url)));
        expect((await upload).ok()).toBe(true);
      } else if (type === "links") {
        await fill("Tiêu đề trang", "Demo Shop");
        await fill("Mô tả trang", locale === "vi" ? "Bộ sưu tập và thông tin cửa hàng" : "Collections and shop information");
        await form.getByRole("textbox", { name: tx("Tên liên kết {index}", { index: 1 }), exact: true }).fill(locale === "vi" ? "Xem bộ sưu tập mới" : "Browse the new collection");
        await form.getByRole("textbox", { name: tx("URL liên kết {index}", { index: 1 }), exact: true }).fill("https://example.com/bo-suu-tap");
        await form.getByRole("button", { name: tx("Thêm liên kết"), exact: true }).click();
        await form.getByRole("textbox", { name: tx("Tên liên kết {index}", { index: 2 }), exact: true }).fill(locale === "vi" ? "Liên hệ cửa hàng" : "Contact the shop");
        await form.getByRole("textbox", { name: tx("URL liên kết {index}", { index: 2 }), exact: true }).fill("https://example.com/lien-he");
      } else if (type === "bio") {
        await fill("Tên", "An Demo");
        await fill("Nghề nghiệp", locale === "vi" ? "Tư vấn khách hàng - Demo Shop" : "Customer advisor - Demo Shop");
        await fill("Mô tả", locale === "vi" ? "Hồ sơ liên hệ minh họa" : "Demo contact profile");
        await form.locator('input[type="email"]').fill("an@example.com");
      } else if (type === "menu") {
        await fill("Tên nhà hàng", "Demo Café");
        await fill("Giới thiệu", locale === "vi" ? "Thực đơn demo" : "Demo menu");
        await form.getByRole("textbox", { name: tx("Tên nhóm món {index}", { index: 1 }), exact: true }).fill(locale === "vi" ? "Cà phê" : "Coffee");
        await fill("Tên món", locale === "vi" ? "Cà phê sữa" : "Milk coffee");
        await fill("Giá", "35.000đ");
      } else if (type === "gallery") {
        await fill("Tiêu đề", locale === "vi" ? "Bộ sưu tập Demo" : "Demo collection");
        await fill("Mô tả", locale === "vi" ? "Ảnh hình học mẫu dùng để thử gallery" : "Sample geometric images for the gallery walkthrough");
        const upload = page.waitForResponse((response) => response.url().endsWith(`/api/workspaces/${workspaceId}/files`) && response.request().method() === "POST");
        const buffer = await pngFromSvg(page, '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#edf5ef"/><rect x="220" y="100" width="200" height="290" rx="28" fill="#176d43"/><circle cx="320" cy="245" r="55" fill="#d5e8aa"/></svg>');
        await form.locator('input[type="file"]').setInputFiles({ name: "demo-product.png", mimeType: "image/png", buffer });
        expect((await upload).ok()).toBe(true);
      } else if (type === "coupon") {
        await fill("Công ty", "Demo Shop");
        await fill("Tiêu đề", locale === "vi" ? "Ưu đãi bộ sưu tập khai trương" : "Launch collection offer");
        await fill("Huy hiệu", "20%");
        await fill("Mã giảm giá", "DEMO20");
        await fill("Điều kiện", locale === "vi" ? "Dữ liệu demo, không có giá trị sử dụng." : "Demo data, not redeemable.");
      } else if (type === "app") {
        await fill("Tên ứng dụng", "Demo Shop App");
        await fill("Nhà phát triển", "Demo Team");
        await fill("Apple App Store", "https://apps.apple.com/app/id0000000000");
        await fill("Google Play", "https://play.google.com/store/apps/details?id=com.example.demo");
      } else if (type === "wifi") {
        await fill("Tên mạng (SSID)", "Demo Guest");
        await form.locator('input[type="password"]').fill("DemoNetworkOnly-2026");
      }

      if (slug === "qr-code-with-logo") {
        await next();
        const upload = page.waitForResponse((response) => response.url().endsWith(`/api/workspaces/${workspaceId}/files`) && response.request().method() === "POST");
        const buffer = await pngFromSvg(page, await readFile(new URL("../public/QR-STU-FAVICON.svg", import.meta.url), "utf8"));
        await page.getByTestId("design-step").locator('input[type="file"]').setInputFiles({ name: "demo-logo.png", mimeType: "image/png", buffer });
        expect((await upload).ok()).toBe(true);
        await page.getByTestId("design-step").getByRole("heading", { name: "Logo", exact: true }).scrollIntoViewIfNeeded();
      } else if (slug === "qr-code-color-contrast") {
        await next();
        const design = page.getByTestId("design-step");
        await design.getByRole("slider", { name: tx("Lề an toàn: {value}", { value: 8 }), exact: true }).fill("20");
        await design.getByRole("button", { name: tx("Màu QR"), exact: true }).click();
        await page.getByLabel(locale === "vi" ? "Mã hex" : "Hex code").fill("166534");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Escape");
        await design.getByRole("heading", { name: tx("Màu sắc"), exact: true }).scrollIntoViewIfNeeded();
      } else {
        await form.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "instant" }));
      }
      await expect(page.locator('[data-qr-renderer][data-status="ready"]').first()).toBeVisible();
      if (type === "gallery" || slug === "qr-code-with-logo") {
        await expect.poll(() => page.locator('main img[src*="/api/files/"]').evaluateAll((images) => images.length > 0 && images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
      }
      if (slug !== "password-protected-qr-code" && !exportCapture) await page.screenshot({ path: `${outputDir}/${slug}-${locale}.png`, animations: "disabled", timeout: 15_000 });
      if (slug !== "qr-code-with-logo" && slug !== "qr-code-color-contrast") await next();
      await next();
      await page.getByTestId("confirm-step").locator("input").first().fill(`Demo ${slug} ${locale}`);
      if (slug === "password-protected-qr-code") {
        await page.getByRole("switch", { name: tx("Bảo vệ bằng mật khẩu"), exact: true }).click();
        await page.getByLabel(tx("Mật khẩu truy cập"), { exact: true }).fill("DemoDocumentOnly-2026");
        await page.getByRole("heading", { name: tx("Tuỳ chọn QR động"), exact: true }).scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${assetDir}/${slug}-${locale}.png`, animations: "disabled", timeout: 15_000 });
      }
      const responsePromise = page.waitForResponse((response) => response.url().endsWith(`/api/workspaces/${workspaceId}/qr`) && response.request().method() === "POST");
      await page.getByTestId("wizard-navigation").getByRole("button", { name: copy.wizardCreate, exact: true }).click();
      const response = await responsePromise;
      expect(response.ok(), await response.text()).toBe(true);
      expect(response.request().postDataJSON().contentType).toBe(type);
      if (slug === "qr-code-color-contrast") expect(response.request().postDataJSON().design).toMatchObject({ foreground: "#166534", margin: 20 });
      await expect(page.getByTestId("created-qr-success")).toBeVisible();
      if (slug === "youtube-video-qr-code") {
        const savedUrl = new URL(response.request().postDataJSON().content.url);
        expect(savedUrl.searchParams.get("v")).toBe("DEMO_VIDEO");
        expect(savedUrl.searchParams.get("t")).toBe("90");
      }
      if (exportCapture) {
        const exports = page.getByTestId("qr-created-modal").getByTestId("qr-export-section");
        await exports.getByRole("button", { name: "512×512", exact: true }).click();
        await page.screenshot({ path: `${assetDir}/${slug}-${locale}.png`, animations: "disabled", timeout: 15_000 });
        for (const format of ["PNG", "SVG"]) {
          const download = page.waitForEvent("download");
          await exports.getByRole("button", { name: format, exact: true }).click();
          const file = await download;
          const stream = await file.createReadStream();
          if (!stream) throw new Error("QR export has no readable data");
          const chunks: Buffer[] = [];
          for await (const chunk of stream) chunks.push(Buffer.from(chunk));
          const bytes = Buffer.concat(chunks);
          expect(file.suggestedFilename().endsWith(`.${format.toLowerCase()}`)).toBe(true);
          if (format === "PNG") {
            expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
            expect(bytes.readUInt32BE(16)).toBe(512);
            expect(bytes.readUInt32BE(20)).toBe(512);
          } else {
            expect(bytes.toString()).toContain("<svg");
            expect(bytes.toString()).toMatch(/<(path|rect)\b/);
          }
        }
      }
    });
  }
}
