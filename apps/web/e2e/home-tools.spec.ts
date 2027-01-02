import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.goto("/");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
});

test("tool tabs preserve the QR draft and support keyboard navigation", async ({ page }) => {
  const input = page.getByTestId("content-form-url").getByRole("textbox");
  await input.fill("https://example.com/kept");
  const tabs = page.getByRole("tablist", { name: "Công cụ tạo mã" });
  await tabs.getByRole("tab", { name: "Mã QR", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("smartlink-tool")).toBeVisible();
  await page.getByTestId("smartlink-tool").getByLabel("URL", { exact: true }).fill("https://example.com/smart-link");
  await tabs.getByRole("tab", { name: "Liên kết thông minh", exact: true }).focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("barcode-tool")).toBeVisible();
  await page.keyboard.press("Home");
  await expect(input).toHaveValue("https://example.com/kept");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("smartlink-tool").getByLabel("URL", { exact: true })).toHaveValue("https://example.com/smart-link");
});

test("QR templates update the preview, shuffle to a different style and keep the link", async ({ page }) => {
  const input = page.getByTestId("content-form-url").getByRole("textbox");
  await input.fill("https://example.com/kept");
  const gallery = page.locator('[data-design-section="templates"]');
  const cards = gallery.locator("button[aria-pressed]");
  const selected = gallery.locator("button[aria-pressed=true]");
  const preview = page.locator("#preview-panel-qr [data-qr-renderer][data-status=ready] svg");
  await expect(cards).toHaveCount(14);
  await expect(cards.first()).toHaveAttribute("aria-pressed", "true");

  const cherry = gallery.getByRole("button", { name: /Anh đào/ });
  await cherry.click();
  await expect(selected).toHaveAccessibleName(/Anh đào/);
  const color = await cherry.locator("linearGradient stop").last().getAttribute("stop-color");
  await expect(preview.locator("linearGradient stop").last()).toHaveAttribute("stop-color", color!);
  await gallery.getByRole("button", { name: "Gợi ý bất ngờ" }).click();
  await expect(cherry).toHaveAttribute("aria-pressed", "false");
  await expect(selected).toHaveCount(1);
  await cards.first().click();
  await expect(preview).toBeVisible();
  await expect(preview.locator("linearGradient")).toHaveCount(0);

  await gallery.getByRole("button", { name: "Tùy chỉnh phong cách" }).click();
  await page.getByRole("button", { name: "Chấm", exact: true }).click();
  await page.getByRole("button", { name: "Thiết kế", exact: true }).click();
  await expect(gallery).toBeVisible();
  await expect(selected).toHaveCount(0);
  await expect(input).toHaveValue("https://example.com/kept");
});

test("the 28 gallery backgrounds keep the selected QR style, opacity and URL in the draft", async ({ page }) => {
  test.setTimeout(90_000);
  const url = "https://example.com/my-glass-qr";
  const input = page.getByTestId("content-form-url").getByRole("textbox");
  await input.fill(url);
  await page.locator('[data-design-section="templates"]').getByRole("button", { name: /Anh đào/ }).click();
  const section = page.locator('[data-design-section="backgrounds"]');
  const choices = section.locator("button[aria-pressed]");
  const preview = page.locator("#preview-panel-qr [data-qr-renderer][data-status=ready]");
  const layer = preview.locator("[data-qr-background]");
  await expect(choices).toHaveCount(28);
  await expect(page.locator('#ung-dung img:not([alt=""])')).toHaveCount(28);
  for (const id of [
    "jade", "orchid", "amber", "koi", "cobalt", "sakura", "onyx",
    "citrus", "rose", "cosmos", "amethyst", "reef", "aurora", "bamboo",
    "lanterns", "tropics", "music", "sunflowers", "frost", "coffee", "butterflies",
    "circuit", "strawberry", "waves", "wedding", "fireflies", "candy", "deco",
  ]) {
    const tile = choices.filter({ has: page.locator(`img[src*="${id}.webp"]`) });
    await tile.click();
    await tile.locator("img").evaluate((img: HTMLImageElement) => img.decode());
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(layer).toHaveAttribute("data-qr-background", id);
  }
  const slider = section.getByRole("slider", { name: "Độ mờ nền" });
  await expect(slider).toHaveValue("100");
  await slider.press("Home");
  await expect(layer.locator("image")).toHaveAttribute("opacity", "0");
  await expect(preview.locator("linearGradient").first()).toBeAttached();
  await slider.fill("46");
  await section.getByRole("button", { name: "Nền Cá Koi" }).click();
  await expect(layer.locator("image")).toHaveAttribute("opacity", "0.46");
  await expect(input).toHaveValue(url);
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("qrstudio:home-wizard:v1")!));
  expect(draft.state.design).toMatchObject({ backgroundTemplate: "koi", backgroundOpacity: 46, cornerDot: "heart" });
  expect(draft.state.contents.url.url).toBe(url);
  await section.getByRole("button", { name: "Bỏ nền" }).click();
  await expect(slider).toHaveCount(0);
  await expect(layer).toHaveCount(0);
  await expect(preview.locator("linearGradient").first()).toBeAttached();
});

test("guest artwork previews locally and travels in the draft in both design modes", async ({ page }) => {
  const uploads: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/files(?:\?|$)/.test(request.url())) uploads.push(request.url());
  });
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/art");
  const section = page.locator('[data-design-section="backgrounds"]');
  const background = section.locator('input[type="file"]');
  await background.setInputFiles("public/marketing/home/gallery/jade.webp", { timeout: 5000 });
  const layer = page.locator('#preview-panel-qr [data-qr-background="custom"] image');
  await expect(layer).toBeAttached();
  await section.getByRole("slider").fill("46");
  await expect(layer).toHaveAttribute("opacity", "0.46");
  await page.getByRole("button", { name: "Logo", exact: true }).click();
  const logos = page.locator('[data-design-section="logo"]');
  await logos.locator('input[type="file"]').setInputFiles("public/social/facebook.svg");
  await logos.getByRole("slider").fill("26");
  await expect(page.locator("#preview-panel-qr svg svg")).toBeAttached();
  await page.locator(".public-qr-style-grid button").last().click();
  await expect(layer).toHaveAttribute("opacity", "0.46");
  await expect(page.getByRole("button", { name: "Tạo & tải mã QR" })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toBeNull();
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("qrstudio:home-wizard:v1")!));
  expect(draft.state.design).toMatchObject({ logoSize: 0.26, backgroundOpacity: 46 });
  expect(draft.state.pendingArtwork.background).toMatch(/^data:image\/(png|webp|jpeg);base64,/);
  expect(draft.state.pendingArtwork.logo).toMatch(/^data:image\/svg\+xml;base64,/);
  expect(JSON.stringify(draft.state.design)).not.toContain("data:image");
  expect(uploads).toEqual([]);
});

test("guests pick a suggested logo, keep it across tabs and carry it into sign-in", async ({ page }) => {
  const uploads: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/files(?:\?|$)/.test(request.url())) uploads.push(request.url());
  });
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/logo");
  const tab = page.getByRole("button", { name: "Logo", exact: true });
  await tab.click();
  const logo = page.locator('[data-design-section="logo"]');
  const presets = logo.getByRole("group", { name: "Logo gợi ý" });
  await expect(presets.getByRole("button")).toHaveCount(15);
  await expect(presets.getByRole("button").first()).toHaveAccessibleName("QR STUDIO");
  await expect(presets.getByRole("button").nth(1)).toHaveAccessibleName("Zalo");

  const ours = presets.getByRole("button", { name: "QR STUDIO", exact: true });
  await ours.focus();
  await page.keyboard.press("Enter");
  await expect(ours).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#preview-panel-qr svg svg")).toBeAttached();

  const facebook = presets.getByRole("button", { name: "Facebook", exact: true });
  await facebook.click();
  await expect(facebook).toHaveAttribute("aria-pressed", "true");
  await expect(ours).toHaveAttribute("aria-pressed", "false");

  // The choice belongs to the code, not to the panel that is currently open.
  await page.locator(".public-qr-style-grid button").last().click();
  await page.locator(".public-qr-style-grid button").first().click();
  await tab.click();
  await expect(facebook).toHaveAttribute("aria-pressed", "true");

  // A personal logo replaces the suggestion, and removing it leaves nothing selected.
  await logo.locator('input[type="file"]').setInputFiles("public/social/instagram.svg");
  await expect(facebook).toHaveAttribute("aria-pressed", "false");
  await logo.getByRole("button", { name: "Bỏ logo" }).click();
  await expect(logo.getByRole("slider")).toHaveCount(0);
  await expect(page.locator("#preview-panel-qr svg svg")).toHaveCount(0);

  await ours.click();
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("qrstudio:home-wizard:v1")!));
  expect(draft.state.pendingArtwork.logo).toMatch(/^data:image\/svg\+xml;base64,/);
  expect(draft.state.design.logoFileId).toBeUndefined();
  expect(uploads).toEqual([]);
  expect((await new AxeBuilder({ page }).include('[data-design-section="logo"]').analyze()).violations).toEqual([]);
});

test("personal image bytes stay out of preview URLs and discarded URLs are released", async ({ page }) => {
  test.setTimeout(60_000);
  const background = page.locator('[data-design-section="backgrounds"]');
  const logo = page.locator('[data-design-section="logo"]');
  const preview = page.locator("#preview-panel-qr [data-qr-renderer][data-status=ready]");
  await background.locator("input[type=file]").setInputFiles("public/marketing/home/gallery/lanterns.webp");
  await expect(background.locator("label img")).toHaveAttribute("src", /^blob:/);
  const backgroundThumb = await background.locator("label img").evaluate((img: HTMLImageElement) => img.src);
  const layer = preview.locator("[data-qr-background] image");
  const backgroundUrl = () => layer.evaluate((image: SVGImageElement) => image.href.baseVal);
  const firstUrl = await backgroundUrl();
  expect(firstUrl).toMatch(/^blob:/);
  await background.getByRole("slider").fill("41");
  await expect(layer).toHaveAttribute("opacity", "0.41");
  expect(await backgroundUrl()).toBe(firstUrl);
  await page.getByRole("button", { name: "Logo", exact: true }).click();
  await logo.locator("input[type=file]").setInputFiles("public/social/facebook-qr-code-generator-logo.webp");
  await expect(logo.locator("label img")).toHaveAttribute("src", /^blob:/);
  const logoThumb = await logo.locator("label img").evaluate((img: HTMLImageElement) => img.src);
  await expect(preview.locator("image")).toHaveCount(2);
  const urls = await preview.locator("image").evaluateAll(images =>
    images.map(image => (image as SVGImageElement).href.baseVal));
  expect(urls).toEqual([expect.stringMatching(/^blob:/), expect.stringMatching(/^blob:/)]);
  const decodable = (sources: string[]) => page.evaluate(async sources => Promise.all(sources.map(async src => {
    const image = new Image();
    image.src = src;
    return image.decode().then(() => true, () => false);
  })), sources);
  expect(await decodable(urls)).toEqual([true, true]);
  await logo.getByRole("button", { name: "Bỏ logo" }).click();
  await expect(preview.locator("image")).toHaveCount(1);
  const remainingUrl = await backgroundUrl();
  await page.getByRole("button", { name: "Thiết kế", exact: true }).click();
  await background.getByRole("button", { name: "Bỏ nền" }).click();
  await expect(preview).toBeVisible();
  await expect(preview.locator("image")).toHaveCount(0);
  const removed = [...urls, firstUrl, remainingUrl, backgroundThumb, logoThumb];
  await expect.poll(() => decodable(removed)).toEqual(removed.map(() => false));
});

test("the mobile preview reopens with the artwork selected while it was minimized", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/mobile");
  const preview = page.locator(".public-qr-preview");
  await preview.getByRole("button", { name: "Hiện xem trước" }).click();
  await preview.getByRole("button", { name: "Ẩn xem trước" }).click();
  const reopen = preview.getByRole("button", { name: "Hiện xem trước" });
  await expect(reopen).toBeVisible();
  const backgrounds = page.locator('[data-design-section="backgrounds"]');
  await backgrounds.locator('input[type="file"]').setInputFiles("public/marketing/home/gallery/reef.webp");
  await backgrounds.getByRole("slider").fill("55");
  await reopen.click();
  await expect(preview.locator('[data-qr-background="custom"] image')).toHaveAttribute("opacity", "0.55");
  await expect(preview.getByRole("button", { name: "Lưu và đăng nhập" })).toBeVisible();
});

test("removing just one personal image preserves the other and only stock artwork allows a free download", async ({ page }) => {
  test.setTimeout(60_000);
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/stock");
  const background = page.locator('[data-design-section="backgrounds"]');
  const logo = page.locator('[data-design-section="logo"]');
  const modes = page.locator(".public-qr-style-grid button");
  await background.locator('input[type="file"]').setInputFiles("public/marketing/home/gallery/amber.webp");
  await background.getByRole("slider").fill("33");
  await page.getByRole("button", { name: "Logo", exact: true }).click();
  await logo.locator('input[type="file"]').setInputFiles("public/social/facebook.svg");
  await logo.getByRole("slider").fill("19");
  await modes.last().click();
  await background.getByRole("button", { name: "Nền Cá Koi" }).click();
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("qrstudio:home-wizard:v1")!).state);
  expect(draft.pendingArtwork.logo).toContain("data:image/svg+xml");
  expect(draft.pendingArtwork.background).toBeUndefined();
  expect(draft.design).toMatchObject({ backgroundTemplate: "koi", backgroundOpacity: 33 });
  await modes.first().click();
  await page.getByRole("button", { name: "Logo", exact: true }).click();
  await logo.getByRole("button", { name: "Bỏ logo" }).click();
  await modes.last().click();
  await expect(page.getByRole("button", { name: "Tạo & tải mã QR", exact: true })).toBeEnabled();
});

test("a dropped wide SVG is cropped at the center and rejected replacements leave it intact", async ({ page }) => {
  const section = page.locator('[data-design-section="backgrounds"]');
  const input = section.locator('input[type="file"]');
  await input.evaluate(element => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="50" width="100" height="100" fill="red"/></svg>';
    const items = new DataTransfer();
    items.items.add(new File([svg], "wide.svg", { type: "image/svg+xml" }));
    element.dispatchEvent(new DragEvent("drop", { dataTransfer: items, bubbles: true, cancelable: true }));
  });
  const thumb = section.locator('label img');
  await expect(thumb).toBeVisible();
  const pixel = await thumb.evaluate(async (element) => {
    const image = element as HTMLImageElement;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 100;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0, 100, 100);
    return [...ctx.getImageData(50, 5, 1, 1).data];
  });
  expect(pixel[0]).toBeGreaterThan(245);
  expect(pixel[3]).toBe(255);
  await section.getByRole("slider").fill("0");
  const original = await thumb.getAttribute("src");
  for (const file of [
    { name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg onload="alert(1)"/>') },
    { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("invalid") },
    { name: "large.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(8 * 1024 * 1024 + 1) },
  ]) {
    await input.setInputFiles(file);
    await expect(section.getByRole("alert")).toBeVisible();
    await expect(thumb).toHaveAttribute("src", original!);
    await expect(section.getByRole("slider")).toHaveValue("0");
  }
  await section.getByRole("button", { name: "Bỏ nền" }).click();
  await expect(thumb).toHaveCount(0);
  await expect(section.getByRole("alert")).toHaveCount(0);
});

test("keyboard adjustment of the background keeps focus while the cookie banner closes", async ({ page }) => {
  const panel = page.locator('[data-design-section="backgrounds"]');
  await panel.getByRole("button", { name: "Nền Cá Koi" }).click();
  const slider = panel.getByRole("slider", { name: "Độ mờ nền" });
  await slider.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: "Tùy chọn phân tích", exact: true })).toBeVisible();
  await expect(slider).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(slider).toHaveValue("98");
});

test("image QR exports a glass template and switches back to local background opacity", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("content-form-url").getByRole("textbox").fill(`https://example.com/${"a".repeat(410)}`);
  await page.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
  await page.getByRole("button", { name: "Nền Hổ phách", exact: true }).click();
  const slider = page.getByRole("slider", { name: "Độ mờ nền" });
  await slider.fill("65");
  await expect(page.locator('#preview-panel-qr [data-qr-background="amber"] image')).toHaveAttribute("opacity", "0.65");
  const qrModule = page.locator('#preview-panel-qr clipPath[id*="dot"] path').first();
  expect(await qrModule.evaluate((path) => (path as SVGPathElement).getBBox().width)).toBeGreaterThan(0);
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tạo & tải mã QR", exact: true }).click();
  const file = await event;
  const png = await readFile((await file.path())!);
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(1200);
  await page.getByRole("button", { name: "Ảnh nền Dải lụa xanh", exact: true }).click();
  await expect(page.locator("[data-qr-background]")).toHaveCount(0);
  await expect(slider).toHaveValue("22");
  await slider.fill("73");
  await expect(page.locator(".public-image-qr")).toHaveCSS("background-image", /0\.27.*backgrounds\/lagoon\.webp/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const previewErrors: string[] = [];
  page.on("pageerror", (error) => previewErrors.push(error.message));
  await page.getByRole("button", { name: "Hiện xem trước" }).click();
  await page.getByRole("button", { name: "Ẩn xem trước" }).click();
  const whale = page.getByRole("button", { name: "Ảnh nền Cá voi", exact: true });
  await whale.click();
  await expect(whale).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Hiện xem trước" }).click();
  await expect(page.locator('.public-image-qr [data-status="ready"] svg')).toBeVisible();
  await expect(slider).toHaveValue("73");
  await expect(page.locator(".public-image-qr")).toHaveCSS("background-image", /0\.27.*backgrounds\/whale\.webp/);
  expect(previewErrors).toEqual([]);
});

test("reference content shortcuts keep input and the type sheet filters and restores focus", async ({ page }) => {
  const shortcuts = page.getByRole("group", { name: "Nội dung liên kết" });
  const input = page.getByTestId("content-form-url").getByRole("textbox");
  await input.fill("invalid-url");
  await page.getByRole("button", { name: "Cập nhật bản xem trước", exact: true }).click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("https://example.com/kept");
  await shortcuts.getByRole("button", { name: "FACEBOOK", exact: true }).click();
  await expect(input).toHaveValue("https://example.com/kept");
  await expect(input).toHaveAttribute("placeholder", "https://facebook.com/");
  const more = shortcuts.getByRole("button", { name: "XEM THÊM", exact: true });
  await more.click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox", { name: "Tìm loại mã QR" }).fill("danh sach");
  await expect(sheet.getByRole("button", { name: "Danh sách liên kết", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).not.toBeVisible();
  await expect(more).toBeFocused();
  await more.click();
  await sheet.getByRole("button", { name: "PDF", exact: true }).click();
  await expect(page.getByTestId("content-form-pdf")).toBeVisible();
});

test("barcode validates input, updates the packaging and downloads all six export formats", async ({ page }) => {
  test.setTimeout(90_000);
  await page.getByRole("tab", { name: "Mã vạch", exact: true }).click();
  const tool = page.getByTestId("barcode-tool");
  const create = tool.getByRole("button", { name: "Tạo mã vạch", exact: true });
  await expect(create).toBeDisabled();
  await tool.getByLabel("Giá trị", { exact: true }).fill("ABC-123456");
  await expect(tool.getByRole("img", { name: "Bản xem trước Code 128", exact: true })).toBeVisible();
  await tool.getByRole("button", { name: "Nhãn vận chuyển", exact: true }).click();
  await expect(tool.locator('[data-shape="shipping"]')).toBeVisible();
  for (const format of ["svg", "png", "jpeg", "webp", "pdf", "eps"]) {
    await tool.getByLabel("Định dạng mã vạch", { exact: true }).selectOption(format);
    const event = page.waitForEvent("download");
    await create.click();
    const download = await event;
    expect(download.suggestedFilename()).toBe(`qr-stu-code-128.${format === "jpeg" ? "jpg" : format}`);
    expect(await download.failure()).toBeNull();
    const contents = await readFile((await download.path())!);
    if (format === "jpeg") expect([...contents.subarray(0, 3)]).toEqual([255, 216, 255]);
    else if (format === "webp") {
      expect(contents.subarray(0, 4).toString()).toBe("RIFF");
      expect(contents.subarray(8, 12).toString()).toBe("WEBP");
    } else {
      const signature = format === "pdf" ? "%PDF-1.4" : format === "eps" ? "%!PS-Adobe" : format === "svg" ? "<svg" : "PNG";
      expect(contents.subarray(format === "png" ? 1 : 0, format === "png" ? 4 : signature.length).toString()).toBe(signature);
    }
  }
  const ean13 = tool.getByRole("button", { name: "EAN-13", exact: true });
  await ean13.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await ean13.click();
  await tool.getByLabel("Giá trị", { exact: true }).fill("4006381333932");
  await expect(tool.getByRole("alert")).toContainText("không hợp lệ");
  await expect(create).toBeDisabled();
  await expect(tool.getByRole("img", { name: /Bản xem trước/ })).toHaveCount(0);
  await tool.getByLabel("Giá trị", { exact: true }).fill("4006381333931");
  await expect(create).toBeEnabled();
});

test("smart-link preview uses entered content and hands a valid URL draft to sign-in", async ({ page }) => {
  await page.getByRole("tab", { name: "Liên kết thông minh", exact: true }).click();
  const tool = page.getByTestId("smartlink-tool");
  await tool.getByRole("button", { name: "Tạo liên kết thông minh", exact: true }).click();
  await expect(tool.getByRole("alert")).toBeVisible();
  await tool.getByLabel("URL", { exact: true }).fill("https://example.com/campaign");
  await tool.getByLabel("Tiêu đề", { exact: true }).fill("Bộ sưu tập mùa hè");
  await tool.getByLabel("Mô tả", { exact: true }).fill("Khám phá bộ sưu tập mới.");
  await expect(tool.locator('[data-channel="0"]')).toContainText("Bộ sưu tập mùa hè");
  await tool.getByRole("group", { name: "Nền tảng xem trước" }).getByRole("button", { name: "Facebook", exact: true }).click();
  await expect(tool.locator('[data-channel="1"]')).toContainText("Khám phá bộ sưu tập mới.");
  await tool.getByRole("button", { name: "Tạo liên kết thông minh", exact: true }).click();
  await expect(tool.getByRole("status")).toContainText("Bản nháp đã được giữ lại");
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toContain("https://example.com/campaign");
});

test("mobile guests can sign in from the fixed smart-link preview over the logo ribbon", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole("tab", { name: "Liên kết thông minh" }).click();
  const tool = page.getByTestId("smartlink-tool");
  await tool.getByLabel("URL", { exact: true }).fill("https://example.com/?utm_source=poster");
  await tool.getByRole("button", { name: "Tạo liên kết thông minh" }).click();
  const signIn = tool.getByRole("link", { name: "Đăng nhập", exact: true });
  await signIn.evaluate((link) => {
    const ribbon = document.querySelector('section[aria-label="Các loại QR"] > div')!;
    const center = (element: Element) => {
      const { top, height } = element.getBoundingClientRect();
      return top + height / 2;
    };
    window.scrollBy({ top: center(ribbon) - center(link), behavior: "instant" });
  });
  await signIn.click({ trial: true, timeout: 5000 });
});

test("image QR offers 24 local backgrounds and exports a PNG without an AI service", async ({ page }) => {
  await page.getByTestId("content-form-url").getByRole("textbox").fill("invalid-url");
  await page.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
  const panel = page.getByRole("tabpanel", { name: "Nền mã QR", exact: true });
  await expect(panel.getByRole("group", { name: "Khung nền", exact: true })).toBeVisible();
  const gallery = panel.getByRole("group", { name: "Ảnh nền", exact: true });
  const tiles = gallery.getByRole("button", { name: /^Ảnh nền / });
  await expect(tiles).toHaveCount(24);
  await gallery.scrollIntoViewIfNeeded();
  const sources = await tiles.locator("img").evaluateAll((images: HTMLImageElement[]) =>
    Promise.all(images.map(async (image) => {
      await image.decode();
      return decodeURIComponent(image.src);
    })),
  );
  expect(new Set(sources).size).toBe(24);
  for (const source of sources) expect(source).toContain("/marketing/home/backgrounds/");
  await gallery.getByRole("button", { name: "Ảnh nền Hoa sen", exact: true }).click();
  await expect(gallery.getByRole("button", { pressed: true })).toHaveAccessibleName("Ảnh nền Hoa sen");
  await expect(page.locator(".public-image-qr")).toHaveCSS("background-image", /backgrounds\/lotus\.webp/);
  await page.getByRole("button", { name: "Tạo & tải mã QR", exact: true }).click();
  await expect(page.getByTestId("wizard-errors")).toContainText("URL website hợp lệ");
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/image-qr");
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tạo & tải mã QR", exact: true }).click();
  const download = await event;
  expect(download.suggestedFilename()).toBe("qr-stu-image-qr.png");
  expect(await download.failure()).toBeNull();
  await expect(page.getByRole("button", { name: /Thiết kế do AI tạo/ })).toHaveCount(0);
});

test("tools fit supported viewports, keep natural text spacing and pass axe", async ({ page }) => {
  test.setTimeout(90_000);
  for (const name of ["Mã QR", "Liên kết thông minh", "Mã vạch"]) {
    await page.getByRole("tablist", { name: "Công cụ tạo mã" }).getByRole("tab", { name, exact: true }).click();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);
      if (width < 1024) {
        const preview = page.locator('[role="tabpanel"]:not([hidden]) .public-qr-preview').first();
        expect(await preview.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThanOrEqual(90);
      }
    }
    const spaced = await page.locator("#tao-qr").evaluate((root) => [...root.querySelectorAll("*")].filter((element) => element.getClientRects().length && !["normal", "0px"].includes(getComputedStyle(element).letterSpacing)).length);
    expect(spaced).toBe(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("[data-marketing-ribbon]")).toHaveAttribute("data-running", "false");
});

for (const smartLink of [false, true]) {
  test(`${smartLink ? "Smart link" : "QR"} options apply to the draft without persisting a password`, async ({ page }) => {
    // Each flow edits all four dialogs and reopens UTM and password before checking the draft.
    test.setTimeout(90_000);
    if (smartLink) await page.getByRole("tab", { name: "Liên kết thông minh" }).click();
    const tool = page.locator(smartLink ? '[data-testid="smartlink-tool"]' : '[data-public-editor]');
    const url = tool.getByLabel("URL", { exact: true });
    await url.fill("https://example.com/offer?lang=vi#form");
    const button = (name: string) => tool.getByRole("button", { name, exact: true });
    const dialog = page.locator("dialog[open]");
    const save = () => dialog.getByRole("button", { name: "Lưu", exact: true }).click();

    await button("UTM").click();
    await dialog.getByLabel(/utm_campaign/).fill("tết");
    await dialog.getByLabel(/utm_source/).fill("poster");
    await dialog.getByLabel(/\(ref\)/).fill("partner");
    await save();
    await expect(button("UTM")).toBeFocused();
    const tagged = new URL(await url.inputValue());
    expect(Object.fromEntries(tagged.searchParams)).toEqual({ lang: "vi", utm_campaign: "tết", utm_source: "poster", ref: "partner" });
    expect(tagged.hash).toBe("#form");
    await button("UTM").click();
    await dialog.getByLabel(/utm_source/).fill("cancel-me");
    await page.keyboard.press("Escape");
    await expect(button("UTM")).toBeFocused();
    await expect(url).toHaveValue(tagged.href);

    await button("Hết hạn").click();
    await dialog.getByLabel("Bắt đầu lúc").fill("2099-01-10T08:00");
    await dialog.getByLabel("Hết hạn lúc").fill("2099-01-09T08:00");
    await save();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await dialog.getByLabel("Hết hạn lúc").fill("2099-01-12T08:00");
    await dialog.getByLabel("Số lượt quét tối đa").fill("50");
    await dialog.getByLabel("URL dự phòng").fill("https://example.com/expired");
    await save();
    await button("Mật khẩu").click();
    await dialog.getByLabel("Mật khẩu truy cập", { exact: true }).fill("example-only");
    await dialog.getByRole("button", { name: "Đặt mật khẩu" }).click();
    await button("Đích đến").click();
    await dialog.getByRole("button", { name: "Thêm quy tắc" }).click();
    await dialog.getByLabel("URL đích", { exact: true }).fill("https://example.com/mobile");
    await dialog.getByRole("button", { name: "Mô phỏng lượt quét" }).click();
    await expect(dialog.locator("output")).toContainText("https://example.com/mobile");
    await save();
    await button(smartLink ? "Tạo liên kết thông minh" : "Lưu và đăng nhập").click();
    const raw = await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"));
    expect(raw).not.toContain("example-only");
    const state = JSON.parse(raw!).state;
    expect(state.contents.url.url).toBe(tagged.href);
    expect(state.advanced).toMatchObject({
      passwordEnabled: true, password: "", expiryEnabled: true, scanLimit: 50, scanLimitEnabled: true,
      startsAt: "2099-01-10T08:00", expiresAt: "2099-01-12T08:00", fallbackUrl: "https://example.com/expired",
      rules: [{ conditions: { devices: ["mobile"] }, destination: "https://example.com/mobile" }],
    });
    await button("Mật khẩu").click();
    await dialog.getByRole("button", { name: "Gỡ mật khẩu" }).click();
    await expect(button(smartLink ? "Tạo liên kết thông minh" : "Lưu và đăng nhập")).toBeEnabled();
  });
}

test("the sign-in prompt follows the latest saved tool and protected images never export a direct link", async ({ page }) => {
  // CI can spend 30 seconds on the two saved drafts and tab transitions.
  test.setTimeout(60_000);
  const qr = page.locator("[data-public-editor]");
  await qr.getByLabel("URL", { exact: true }).fill("https://example.com/qr");
  await qr.getByRole("button", { name: "Mật khẩu", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mật khẩu truy cập").fill("test-example");
  await dialog.getByRole("button", { name: "Đặt mật khẩu" }).click();
  await qr.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
  await qr.getByRole("button", { name: "Ảnh nền Trăng sao", exact: true }).click();
  await expect(qr.getByRole("button", { name: "Tạo & tải mã QR" })).toHaveCount(0);
  const save = qr.getByRole("button", { name: "Lưu và đăng nhập", exact: true });
  await save.click();
  await expect(qr.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  await page.getByRole("tab", { name: "Liên kết thông minh" }).click();
  const smartlink = page.getByTestId("smartlink-tool");
  await smartlink.getByLabel("URL", { exact: true }).fill("https://example.com/link");
  await smartlink.getByRole("button", { name: "Tạo liên kết thông minh", exact: true }).click();
  await expect(smartlink.getByRole("link", { name: "Đăng nhập", exact: true })).toHaveAttribute("href", /resumeQr/);
  await page.getByRole("tab", { name: "Mã QR", exact: true }).click();
  await expect(save).toBeEnabled();
  await expect(qr.getByText("Bản nháp đã được giữ lại")).toHaveCount(0);
  await save.click();
  await expect(qr.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("qrstudio:home-wizard:v1")!).state);
  expect(draft.contents.url.url).toBe("https://example.com/qr");
  expect(draft.pendingArtwork.background).toMatch(/^data:image/);
  expect(draft.advanced.password).toBe("");
  await page.getByRole("tab", { name: "Liên kết thông minh" }).click();
  await expect(smartlink.getByRole("link", { name: "Đăng nhập", exact: true })).toHaveCount(0);
});
