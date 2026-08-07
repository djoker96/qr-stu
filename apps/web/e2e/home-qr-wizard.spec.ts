import { expect, test } from "@playwright/test";

test("homepage SSR renders the full public wizard without duplicate landmarks", async ({
  page,
  request,
}) => {
  const response = await request.get("/");
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  expect((html.match(/aria-pressed=/g) ?? []).length).toBe(12);
  expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
  expect((html.match(/<main\b/g) ?? []).length).toBe(1);
  expect(html).toContain("<title>Tạo mã QR miễn phí trực tuyến</title>");
  expect(html).toContain(
    'name="description" content="Tạo mã QR cho URL, PDF và danh sách liên kết miễn phí. Tùy chỉnh thiết kế, xem trước trực tuyến và quản lý QR động bằng QRStudio."',
  );
  expect(html).toContain('property="og:title" content="Tạo mã QR miễn phí trực tuyến | QRStudio"');
  expect(html).toContain('property="og:type" content="website"');
  expect(html).toContain('property="og:locale" content="vi_VN"');
  expect(html).toContain('name="twitter:card" content="summary_large_image"');
  expect(html).toContain('name="twitter:title" content="Tạo mã QR miễn phí trực tuyến | QRStudio"');
  expect(html).toContain('rel="canonical"');
  for (const heading of [
    "Trình tạo mã QR trực tuyến dễ sử dụng",
    "Tạo mã QR cho mọi loại nội dung",
    "Cách tạo mã QR miễn phí",
    "Mã QR tĩnh và mã QR động khác nhau như thế nào?",
    "Thiết kế mã QR theo thương hiệu của bạn",
    "Những tính năng giúp bạn quản lý mã QR hiệu quả",
    "Bảng giá hiện tại",
    "Mã QR được sử dụng như thế nào?",
    "Vì sao nên sử dụng mã QR?",
    "Mẹo tạo mã QR dễ quét và an toàn",
    "Tạo và quản lý mã QR an toàn",
    "Câu hỏi thường gặp về tạo mã QR",
    "Tạo mã QR của bạn ngay hôm nay",
  ]) {
    expect(html).toContain(heading);
  }
  expect((html.match(/<ol\b/g) ?? []).length).toBe(3);
  expect((html.match(/<table\b/g) ?? []).length).toBe(1);
  expect((html.match(/<dl\b/g) ?? []).length).toBe(1);
  expect(html).not.toContain("1.947");
  expect(html).not.toContain("99,94%");
  expect(html).not.toContain("/tao-ma-qr-cho-link/");
  expect(html).not.toContain("Realtime, quốc gia/thành phố, bản đồ quét");
  expect(html).not.toContain("Thương hiệu & tên miền riêng");
  expect(html).not.toContain("Tích hợp, API & webhook");
  expect(html).not.toContain("Đang tải Wizard");

  await page.goto("/");
  await expect(page.locator("#tao-qr")).toBeVisible();
  await expect(page.locator('#tao-qr button[aria-disabled="true"]')).toHaveCount(9);
  await expect(page.locator("#tinh-nang")).toHaveCount(1);
  await expect(page.locator("#bang-gia")).toHaveCount(1);
  await expect(page.locator("#cau-hoi")).toHaveCount(1);
  await expect(page.getByRole("radio", { name: "Theo tháng" })).toBeChecked();
  await expect(page.locator("#pricing-monthly-panel")).toBeVisible();
  await expect(page.locator("#pricing-yearly-panel")).toBeHidden();
  await expect(page.locator("#pricing-monthly-panel")).toContainText("199.000đ");
  await expect(page.locator('label[for="pricing-yearly"]')).toContainText("(-20%)");
  await page.locator('label[for="pricing-yearly"]').click();
  await expect(page.locator("#pricing-yearly-panel")).toBeVisible();
  await expect(page.locator("#pricing-monthly-panel")).toBeHidden();
  await expect(page.locator("#pricing-yearly-panel")).toContainText("159.000đ");
  await expect(page.locator("#pricing-yearly-panel")).not.toContainText("1.908.000đ");

  const heroBox = await page.locator("main > section").first().boundingBox();
  const creatorBox = await page.locator("#tao-qr").boundingBox();
  expect(heroBox).not.toBeNull();
  expect(creatorBox).not.toBeNull();
  expect(creatorBox!.y).toBeGreaterThan(heroBox!.y + heroBox!.height - 1);
  expect(creatorBox!.y).toBeLessThan(page.viewportSize()!.height);

  for (const viewport of [
    { width: 320, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 900 },
    { width: 1024, height: 900 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.reload();
    const responsiveCreator = await page.locator("#tao-qr").boundingBox();
    expect(responsiveCreator).not.toBeNull();
    expect(responsiveCreator!.y).toBeLessThan(viewport.height);
  }
});

test("guest wizard keeps a complete links draft before authentication", async ({ page }) => {
  const uploadRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/workspaces//files")) uploadRequests.push(request.url());
  });

  await page.goto("/");
  await page
    .locator("#tao-qr button")
    .filter({ hasText: "Danh sách liên kết" })
    .click();
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();

  const form = page.getByTestId("content-form-links");
  await page.getByRole("tab", { name: "Sau khi quét" }).click();
  const preview = page.frameLocator('[data-testid="scan-preview-frame"]');
  await expect(preview.locator(".links-hero")).toHaveCSS(
    "background-color",
    "rgb(130, 205, 0)",
  );
  await form.getByRole("button", { name: "Màu nền header" }).click();
  await page.getByLabel("Mã hex").fill("123456");
  await expect(preview.locator(".links-hero")).toHaveCSS(
    "background-color",
    "rgb(18, 52, 86)",
  );
  await form.getByRole("button", { name: "Màu nền header" }).click();
  await form.locator("input").first().fill("Link hub");
  await form.locator("textarea").fill("Mô tả đầy đủ");
  await form.getByLabel("Tên liên kết 1").fill("Trang chủ");
  await form.getByLabel("URL liên kết 1").fill("https://example.com");
  await form.getByRole("button", { name: "Thêm liên kết" }).click();
  await form.getByLabel("Tên liên kết 2").fill("Blog");
  await form.getByLabel("URL liên kết 2").fill("https://example.com/blog");
  await form.getByRole("button", { name: "Thêm mạng xã hội" }).click();
  await form.getByLabel("URL social 1").fill("https://instagram.com/demo");

  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page.locator('[data-frame-option="badge"]').click();
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page.getByTestId("confirm-step").locator("input").first().fill("Links draft");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();

  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toContain(
    "https://example.com/blog",
  );
  expect(uploadRequests).toEqual([]);

  await page.reload();
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  await page.getByRole("button", { name: "Quay lại", exact: true }).click();
  await page.getByRole("button", { name: "Quay lại", exact: true }).click();
  const restored = page.getByTestId("content-form-links");
  await expect(restored.locator("input").first()).toHaveValue("Link hub");
  await expect(restored.locator("textarea")).toHaveValue("Mô tả đầy đủ");
  await expect(restored.getByLabel("URL liên kết 2")).toHaveValue("https://example.com/blog");
  await expect(restored.getByLabel("URL social 1")).toHaveValue("https://instagram.com/demo");
});

test("guest PDF can defer its upload until after authentication", async ({ page }) => {
  await page.goto("/");
  await page.locator("#tao-qr button").filter({ hasText: /^PDF/ }).click();
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(page.getByTestId("content-form-pdf")).toContainText("cần đăng nhập");
  await page.getByTestId("content-form-pdf").getByLabel("Tiêu đề PDF").fill("Tài liệu demo");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page.getByTestId("confirm-step").locator("input").first().fill("PDF draft");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
});

test("switches back to the QR preview when design geometry changes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#tao-qr button").filter({ hasText: "Trang web" }).click();
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/preview");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();

  const qrTab = page.getByRole("tab", { name: "Mã QR" });
  const scanTab = page.getByRole("tab", { name: "Sau khi quét" });
  for (const option of [
    page.getByRole("button", { name: "Chấm", exact: true }),
    page.getByRole("button", { name: "Mắt ngoài rounded", exact: true }),
    page.getByRole("button", { name: "Mắt trong dot", exact: true }),
  ]) {
    await scanTab.click();
    await expect(scanTab).toHaveAttribute("aria-selected", "true");
    await option.click();
    await expect(qrTab).toHaveAttribute("aria-selected", "true");
  }
});
