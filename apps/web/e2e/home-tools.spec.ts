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

test("image QR uses a local background and exports a PNG without an AI service", async ({ page }) => {
  await page.getByTestId("content-form-url").getByRole("textbox").fill("invalid-url");
  await page.getByRole("button", { name: /Mã QR hình ảnh/ }).click();
  await page.getByRole("button", { name: "Ảnh nền marble", exact: true }).click();
  await expect(page.locator(".public-image-qr")).toHaveCSS("background-image", /background-marble/);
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
        expect(await preview.evaluate((element) => element.getBoundingClientRect().width)).toBeLessThanOrEqual(180);
      }
    }
    const spaced = await page.locator("#tao-qr").evaluate((root) => [...root.querySelectorAll("*")].filter((element) => element.getClientRects().length && !["normal", "0px"].includes(getComputedStyle(element).letterSpacing)).length);
    expect(spaced).toBe(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("[data-marketing-ribbon]")).toHaveAttribute("data-running", "false");
});
