import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import sharp from "sharp";

// The CI runner needs about five times as long as a laptop: over 30 s for the first test, 4 s to draw and scan one artwork.
test.describe.configure({ timeout: 90_000 });
const expect = baseExpect.configure({ timeout: 15_000 });
const target = "https://example.com/hanoi?a=11&b=2#art";

async function openImage(page: Page) {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.goto("/");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
  await page.getByTestId("content-form-url").getByRole("textbox").fill(target);
  await page.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
}

async function downloadPng(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tạo & tải mã QR", exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("qr-stu-art.png");
  return readFile(await download.path());
}

async function readDownload(page: Page) {
  const png = await downloadPng(page);
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([1200, 1200]);
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

test("artwork and 3D themes retain their choices and only download a verified current URL", async ({ page }) => {
  await openImage(page);
  const original = page.getByRole("tab", { name: "Mẫu nền 3D" });
  await expect(original).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Nền Hổ phách" }).click();
  await original.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Mã QR nghệ thuật" })).toBeFocused();
  await expect(page.getByRole("group", { name: "Chủ đề" }).getByRole("button")).toHaveCount(14);
  await expect(page.getByRole("group", { name: "Phong cách", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Cá Koi", exact: true }).click();
  await expect(page.getByText("Mã QR đã được kiểm tra", { exact: true })).toBeVisible();
  expect(await readDownload(page)).toBe(target);
  await original.click();
  await expect(page.getByRole("button", { name: "Nền Hổ phách" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
  await expect(page.getByRole("button", { name: "Cá Koi", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Mã QR tùy chỉnh/ }).click();
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByRole("button", { name: "Đã lưu bản nháp" })).toBeDisabled();
  await page.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
  await expect(page.getByRole("button", { name: "Tạo & tải mã QR" })).toBeEnabled();
  const input = page.getByTestId("content-form-url").getByRole("textbox");
  await input.fill("invalid");
  await expect(page.getByRole("button", { name: "Tạo & tải mã QR" })).toBeDisabled();
  await expect(page.locator("[data-art-editor]")).toContainText("Nhập đường dẫn hợp lệ ở bước 1");
  await expect(page.getByRole("progressbar", { name: "Xử lý trên máy" })).toHaveCount(0);
  await input.fill(target + "2");
  expect(await readDownload(page)).toBe(target + "2");
});

test("local progress follows the current artwork and never starts AI generation", async ({ page }) => {
  const posts: string[] = [];
  await page.route("**/api/qr-art**", (route) => {
    if (route.request().method() === "POST") posts.push(route.request().url());
    return route.fulfill({ json: { providers: ["openai"], quota: null } });
  });
  // Hold the source, not a timer, so a fast worker cannot finish before the assertion.
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/qr-art/monkey.webp", async (route) => { await held; await route.continue(); });
  await openImage(page);
  const editor = page.locator("[data-art-editor]");
  const progress = editor.getByRole("progressbar", { name: "Xử lý trên máy" });
  const download = page.getByRole("button", { name: "Tạo & tải mã QR" });
  await editor.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
  try {
    await expect(progress).toBeVisible();
    await expect(editor).toContainText("Đang xử lý");
    await expect(download).toBeDisabled();
    await editor.getByRole("button", { name: "Dùng AI" }).click();
    await expect(progress).toHaveCount(0);
    await expect(editor.getByRole("link", { name: "Đăng nhập để dùng AI" })).toBeVisible();
    await editor.getByRole("button", { name: "Xử lý trên máy" }).click();
    await expect(progress).toBeVisible();
  } finally {
    release();
  }
  await expect(download).toBeEnabled();
  await expect(editor).toContainText("Sẵn sàng");
  await expect(progress).toHaveCount(0);
  expect(posts).toEqual([]);
});

test("artwork downloads stay independent from a private background in the other tab", async ({ page }) => {
  await openImage(page);
  const backgrounds = page.locator('[data-design-section="backgrounds"]');
  await backgrounds.locator('input[type="file"]').setInputFiles("public/marketing/home/gallery/lanterns.webp");
  await backgrounds.getByRole("slider").fill("62");
  await page.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
  expect(await readDownload(page)).toBe(target);
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toBeNull();
  await page.getByRole("tab", { name: "Mẫu nền 3D" }).click();
  await expect(backgrounds.getByRole("slider")).toHaveValue("62");
  await expect(page.getByRole("button", { name: "Lưu và đăng nhập", exact: true })).toBeVisible();
});

test("a private local upload can be cropped and scanned on mobile", async ({ page }) => {
  let posted = false;
  page.on("request", (r) => { if (r.url().includes("/api/qr-art") && r.method() === "POST") posted = true; });
  await page.setViewportSize({ width: 390, height: 844 });
  await openImage(page);
  await page.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
  const file = page.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
  await file.setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("bad") });
  await expect(page.locator("[data-art-editor] [role=alert]")).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Xử lý trên máy" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tạo & tải mã QR" })).toBeDisabled();
  await file.setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg",
    buffer: await sharp("public/marketing/home/qr-art/trex.webp").resize(740, 435).jpeg().toBuffer() });
  await page.getByRole("slider", { name: "Thu phóng" }).fill("145");
  await page.getByRole("slider", { name: "Mức độ hòa trộn" }).fill("82");
  expect(await readDownload(page)).toBe(target);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    expect(await page.locator("html").evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(width);
  }
  expect(posted).toBe(false);
  const result = await new AxeBuilder({ page }).include("[data-art-editor]").analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
});

test("a lost generation response and a model reaching its daily limit do not lose the result", async ({ page }) => {
  let posts = 0, checks = 0;
  let id = "", base = "", png = "";
  await page.route("**/api/qr-art**", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      posts++;
      ({ id, image: base } = request.postDataJSON());
      return route.fulfill({ status: 502 });
    }
    const job = new URL(request.url()).searchParams.get("id");
    if (!job) return route.fulfill({ json: {
      providers: posts ? ["grok"] : ["openai", "grok"],
      quota: { remaining: 3 - posts, limit: 3, period: "lifetime" },
    } });
    expect(job).toBe(id);
    if (++checks === 1) return route.fulfill({ status: 404, json: { error: "not_found" } });
    return route.fulfill({ json: { status: "success", base, png } });
  });
  await openImage(page);
  await page.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
  png = (await downloadPng(page)).toString("base64");
  await page.getByRole("button", { name: "Dùng AI" }).click();
  await page.getByRole("button", { name: /Tạo mã QR nghệ thuật/ }).click();
  await expect(page.getByLabel("Mô hình AI")).toHaveValue("grok");
  expect(await readDownload(page)).toBe(target);
  await page.getByRole("slider", { name: "Mức độ hòa trộn" }).fill("91");
  expect(await readDownload(page)).toBe(target);
  expect(posts).toBe(1);
});
