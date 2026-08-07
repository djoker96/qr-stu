import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";

const databaseUrl = process.env.DATABASE_URL ?? "";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4100";
const internalSecret = process.env.INTERNAL_SECRET ?? "e2e-secret";
const isDedicatedTestDatabase = /qr_saas_test(?:\?|$)/.test(databaseUrl);

test.skip(
  !isDedicatedTestDatabase,
  "QR wizard E2E chỉ chạy trên database qr_saas_test",
);
test.describe.configure({ mode: "serial" });

let workspaceId = "";
let userId = "";
let email = "";

test.beforeAll(async () => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    email = `qr-wizard-${Date.now()}@e2e.test`;
    const [user] = await db.insert(schema.users).values({ email }).returning();
    const [workspace] = await db
      .insert(schema.workspaces)
      .values({ name: "QR Wizard E2E", ownerId: user!.id })
      .returning();
    await db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: workspace!.id, userId: user!.id, role: "owner" });
    // Gói Pro: kịch bản này kiểm tra mọi loại QR và mọi định dạng/kích thước xuất file.
    // Ranh giới khoá của gói Free được phủ ở detail.test.ts.
    await db
      .insert(schema.subscriptions)
      .values({ workspaceId: workspace!.id, planTier: "pro" });
    userId = user!.id;
    workspaceId = workspace!.id;
  } finally {
    await sql.end();
  }
});

test.beforeEach(async ({ context }) => {
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const session = await createSession(db, userId);
    await context.addCookies([
      { name: "qr_session", value: session.token, url: baseURL },
    ]);
  } finally {
    await sql.end();
  }
});

test.afterAll(async () => {
  if (!workspaceId || !userId) return;
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    await db
      .delete(schema.workspaces)
      .where(eq(schema.workspaces.id, workspaceId));
    await db.delete(schema.users).where(eq(schema.users.id, userId));
  } finally {
    await sql.end();
  }
});

async function openWizard(page: Page) {
  await page.goto(`/workspaces/${workspaceId}/qr/new`);
  await expect(
    page.getByRole("heading", { name: "Tạo mã QR mới" }),
  ).toBeVisible();
}

async function next(page: Page) {
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
}

test("hiển thị khung, pattern và shape mắt trong trong preview SVG", async ({ page }) => {
  await openWizard(page);
  await next(page);
  await page
    .getByTestId("content-form-url")
    .getByRole("textbox")
    .fill("https://example.com/frames");
  await next(page);

  const frames = [
    "tote-bag",
    "ribbon",
    "pin-footer",
    "phone",
    "pointer-caption",
    "detached-caption",
    "beer-mug",
  ];
  const renderer = page.locator("[data-qr-renderer]");

  const outerRow = await page.getByText("Mắt ngoài", { exact: true }).boundingBox();
  const innerRow = await page.getByText("Mắt trong", { exact: true }).boundingBox();
  expect(innerRow!.y).toBeGreaterThan(outerRow!.y + outerRow!.height);
  for (const removed of ["Bàn tay", "Đầu bếp", "Cốc cà phê", "Xe giao hàng", "Phong bì"])
    await expect(page.getByRole("button", { name: removed, exact: true })).toHaveCount(0);

  for (const frame of frames) {
    const option = page.locator(`[data-frame-option="${frame}"]`);
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(renderer).toHaveAttribute("data-status", "ready");
    await expect(renderer.locator("svg")).toHaveAttribute("data-qr-frame", frame);
    await expect(renderer.locator("svg text")).toHaveText("QUÉT MÃ QR");
  }

  await page.getByRole("switch", { name: "Nền trong suốt" }).click();
  for (const frame of ["caption", "speech", "ribbon", "pin-footer", "phone", "beer-mug"]) {
    await page.locator(`[data-frame-option="${frame}"]`).click();
    await expect(renderer).toHaveAttribute("data-status", "ready");
    await expect(
      renderer.locator('[data-qr-code="true"] [fill="#ffffff"]').first(),
    ).toBeAttached();
  }

  for (const [label, value] of [
    ["Kim cương", "diamond"],
    ["Dấu nhân", "cross"],
    ["Khảm", "mosaic"],
    ["Dấu cộng", "plus"],
    ["Ngôi sao", "star"],
    ["Trái tim", "heart"],
    ["Lấp lánh", "sparkle"],
    ["Ô vuông nhỏ", "small-square"],
  ] as const) {
    const option = page.getByRole("button", { name: label, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(renderer).toHaveAttribute("data-status", "ready");
    await expect(renderer.locator("svg")).toHaveAttribute("data-dot-style", value);
    await expect(
      renderer.locator('clipPath[id*="clip-path-dot-color"] path').first(),
    ).toBeAttached();
  }

  for (const eye of ["rounded", "classy", "classy-rounded"]) {
    const option = page.getByRole("button", {
      name: `Mắt ngoài ${eye}`,
      exact: true,
    });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(renderer.locator("svg")).toHaveAttribute(
      "data-corner-square-style",
      eye,
    );
  }

  for (const eye of ["star", "diamond", "cross", "flower", "plus", "club", "heart"]) {
    const option = page.getByRole("button", {
      name: `Mắt trong ${eye}`,
      exact: true,
    });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(renderer.locator("svg")).toHaveAttribute(
      "data-corner-dot-style",
      eye,
    );
    await expect(
      renderer.locator('clipPath[id*="clip-path-corners-dot"] path'),
    ).toHaveCount(3);
  }
});

test("tạo Website có thiết kế, xuất SVG và hiển thị cùng renderer ở trang chi tiết", async ({
  page,
}) => {
  await openWizard(page);
  await next(page);
  await page
    .getByTestId("content-form-url")
    .getByRole("textbox")
    .fill("https://example.com/offer");
  await page.getByRole("tab", { name: "Sau khi quét" }).click();
  const scanPreview = page.frameLocator('[data-testid="scan-preview-frame"]');
  await expect(
    scanPreview.getByRole("heading", { name: "Đang mở trang web…" }),
  ).toBeVisible();
  await expect(scanPreview.getByText("https://example.com/offer")).toBeVisible();
  await expect(scanPreview.getByText("Mở trang web", { exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: "Mã QR" }).click();
  await next(page);

  await page.getByRole("button", { name: "Chấm", exact: true }).click();
  await page.getByRole("switch", { name: "Dùng gradient" }).click();
  await page.getByRole("button", { name: /Chú thích/ }).click();
  await page
    .getByText("Nội dung CTA", { exact: true })
    .locator("..")
    .getByRole("textbox")
    .fill("QUÉT ƯU ĐÃI");
  const renderer = page.locator("[data-qr-renderer]");
  await expect(renderer).toHaveAttribute("data-status", "ready");
  await expect(renderer.locator("svg")).toBeVisible();

  await next(page);
  await page
    .getByTestId("confirm-step")
    .locator("input")
    .first()
    .fill("Website E2E");
  const wizardExport = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Xuất file" }),
  });
  for (const format of ["PNG", "JPEG", "SVG", "PDF", "EPS", "IN ẤN"])
    await expect(
      wizardExport.getByRole("button", { name: format, exact: true }),
    ).toBeVisible();
  const wizardSize = wizardExport.getByRole("group", {
    name: "Kích thước tải xuống",
  });
  expect(await wizardSize.getByRole("button").allTextContents()).toEqual([
    "512×512",
    "1024×1024",
    "2048×2048",
    "4096×4096",
  ]);
  await expect(
    wizardSize.getByRole("button", { name: "1024×1024", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith(`/api/workspaces/${workspaceId}/qr`),
  );
  await page.getByRole("button", { name: "Tạo mã QR", exact: true }).click();
  const createResponse = await responsePromise;
  expect(createResponse.ok()).toBeTruthy();
  const created = (await createResponse.json()) as {
    id: string;
    slug: string;
    qrData: string;
  };
  await expect(page.getByText("Mã QR đã được tạo")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("xQRcode_Website_E2E.svg");
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  expect(await readFile(downloadPath!, "utf8")).toContain("QUÉT ƯU ĐÃI");

  for (const format of ["PNG", "JPEG"] as const) {
    const rasterDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: format, exact: true }).click();
    const rasterDownload = await rasterDownloadPromise;
    const rasterPath = await rasterDownload.path();
    expect(rasterPath).toBeTruthy();
    const bytes = await readFile(rasterPath!);
    if (format === "PNG")
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    else expect(bytes.subarray(0, 2).toString("hex")).toBe("ffd8");
  }

  const epsDownloadPromise = page.waitForEvent("download");
  await wizardExport.getByRole("button", { name: "EPS", exact: true }).click();
  const epsDownload = await epsDownloadPromise;
  expect(epsDownload.suggestedFilename()).toBe("xQRcode_Website_E2E.eps");
  const epsPath = await epsDownload.path();
  expect(epsPath).toBeTruthy();
  const eps = await readFile(epsPath!, "utf8");
  expect(eps).toContain("rectfill");
  expect(eps).not.toContain("DCTDecode");

  const internal = await page.request.get(`/api/internal/qr/${created.slug}`, {
    headers: { "x-internal-secret": internalSecret },
  });
  expect(internal.ok()).toBeTruthy();
  expect(await internal.json()).toMatchObject({
    destination: "https://example.com/offer",
  });

  await page.getByRole("link", { name: "Mở trang chi tiết" }).click();
  await expect(page).toHaveURL(new RegExp(`/qr/${created.id}$`));
  await expect(page.locator("[data-qr-renderer]")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await expect(page.getByText("Dynamic · url", { exact: true })).toBeVisible();

  const downloadPanel = page.getByText("Tải QR xuống").locator("..");
  for (const format of ["PNG", "JPEG", "SVG", "PDF", "EPS", "IN ẤN"])
    await expect(
      downloadPanel.getByRole("button", { name: format, exact: true }),
    ).toBeVisible();
  for (const size of [512, 1024, 2048, 4096])
    await expect(
      downloadPanel.getByRole("button", {
        name: `${size}×${size}`,
        exact: true,
      }),
    ).toBeVisible();
  await expect(
    downloadPanel.getByRole("button", { name: "1024×1024", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const sizeLabel = await downloadPanel.getByText("Kích thước", { exact: true }).boundingBox();
  const formatLabel = await downloadPanel.getByText("Định dạng", { exact: true }).boundingBox();
  expect(sizeLabel?.y).toBeLessThan(formatLabel?.y ?? 0);

  await downloadPanel
    .getByRole("button", { name: "512×512", exact: true })
    .click();
  const detailDownloadPromise = page.waitForEvent("download");
  await downloadPanel
    .getByRole("button", { name: "PNG", exact: true })
    .click();
  const detailDownload = await detailDownloadPromise;
  const detailDownloadPath = await detailDownload.path();
  expect(detailDownloadPath).toBeTruthy();
  const detailPng = await readFile(detailDownloadPath!);
  expect(detailPng.readUInt32BE(16)).toBe(512);
  expect(detailPng.readUInt32BE(20)).toBe(512);
});

test("tạo Danh sách liên kết, sắp xếp và mở trang đích mobile", async ({
  page,
}) => {
  await openWizard(page);
  await page.getByRole("button", { name: /^Danh sách liên kết/ }).click();
  await next(page);
  const form = page.getByTestId("content-form-links");
  await form.locator('input:not([type="file"])').first().fill("Kênh Acme");
  await form.getByLabel("Tên liên kết 1").fill("Trang chủ");
  await form.getByLabel("URL liên kết 1").fill("https://example.com");
  await form.getByRole("button", { name: "Thêm liên kết" }).click();
  await form.getByLabel("Tên liên kết 2").fill("Cửa hàng");
  await form.getByLabel("URL liên kết 2").fill("https://shop.example.com");
  await form.getByLabel("Đưa liên kết 2 lên").click();
  await expect(form.getByLabel("Tên liên kết 1")).toHaveValue("Cửa hàng");

  await next(page);
  await next(page);
  await page
    .getByTestId("confirm-step")
    .locator("input")
    .first()
    .fill("Links E2E");
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith(`/api/workspaces/${workspaceId}/qr`),
  );
  await page.getByRole("button", { name: "Tạo mã QR", exact: true }).click();
  const createResponse = await responsePromise;
  const submitted = createResponse.request().postDataJSON();
  const created = (await createResponse.json()) as { id: string };
  expect(submitted).toMatchObject({
    content: {
      title: "Kênh Acme",
      description: "",
      socials: [],
    },
  });
  expect(JSON.stringify(submitted)).not.toContain("preview-sample:");
  expect(JSON.stringify(submitted)).not.toContain("data:image/svg+xml");
  await expect(page.getByText("Mã QR đã được tạo")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/p/${created.id}`);
  await expect(page.getByRole("heading", { name: "Kênh Acme" })).toBeVisible();
  const links = page.locator(".link-card");
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveText("Cửa hàng");
  await expect(links.nth(1)).toHaveText("Trang chủ");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});

test("tạo BIO với liên hệ, màu, social và liên kết động trong preview", async ({
  page,
}) => {
  await openWizard(page);
  await page.getByRole("button", { name: /^BIO/ }).click();
  await next(page);

  const form = page.getByTestId("content-form-bio");
  await form.getByLabel("Tên").fill("Xuân Anh");
  await form.getByLabel("Nghề nghiệp").fill("Nhà sáng tạo nội dung.");
  await form.getByLabel("Mô tả").fill("Mô tả hồ sơ BIO");
  await form.getByLabel("Số điện thoại").fill("+84 96 8888 1996");
  await form.getByLabel("Email").fill("contact@qrstudio.com");
  await form.getByLabel("Địa chỉ").fill("L7-22 Đại Kim, Hoàng Mai, Hà Nội");
  await form.getByLabel("Website").fill("https://qrstudio.com");

  await form.getByRole("button", { name: "Màu nền nút liên hệ" }).click();
  await form.getByRole("button", { name: "#2563eb", exact: true }).click();
  await form.getByRole("button", { name: "Màu icon liên hệ" }).click();
  await form.getByRole("button", { name: "#ffffff", exact: true }).click();

  await form.getByRole("button", { name: "Thêm thông tin" }).click();
  await form.getByLabel("Nhãn thông tin 1").fill("Mã số thuế");
  await form.getByLabel("thông tin 1").fill("0123456789");

  await form.getByLabel("Tên liên kết 1").fill("Link 01");
  await form.getByLabel("URL liên kết 1").fill("https://example.com/link-01");
  for (const [index, url] of [
    "https://facebook.com/example",
    "https://instagram.com/example",
    "https://tiktok.com/@example",
    "https://youtube.com/@example",
  ].entries()) {
    await form.getByLabel(`URL social ${index + 1}`).fill(url);
  }

  await page.getByRole("tab", { name: "Sau khi quét" }).click();
  const frame = page.frameLocator('[data-testid="scan-preview-frame"]');
  await expect(frame.locator(".bio-profile")).toBeVisible();
  await expect(frame.getByRole("heading", { name: "Xuân Anh" })).toBeVisible();
  await expect(frame.locator(".bio-contact-actions a")).toHaveCount(4);
  await expect(frame.locator(".bio-social-card")).toHaveCount(4);
  await expect(frame.locator(".bio-contact-row")).toHaveCount(5);
  await expect(frame.locator(".bio-link-card")).toHaveCount(1);
  await expect(frame.locator(".bio-social-icon[src$='facebook.svg']")).toBeVisible();
});

test("tạo PDF cập nhật nội dung và màu theme tức thời trong preview", async ({
  page,
}) => {
  await openWizard(page);
  await page.getByRole("button", { name: /^PDF/ }).click();
  await next(page);

  const form = page.getByTestId("content-form-pdf");
  await form.getByLabel("Tiêu đề PDF").fill("Catalogue mùa hè");
  await form.getByLabel("Mô tả ngắn").fill("Bảng sản phẩm kèm giá");
  await form.getByLabel("Mô tả dài").fill("Thông tin chi tiết cho khách hàng.");

  await form.getByRole("button", { name: "Màu nền", exact: true }).click();
  await form.getByRole("button", { name: "#2563eb", exact: true }).click();
  await form.getByRole("button", { name: "Màu nút", exact: true }).click();
  await form.getByRole("button", { name: "#7c3aed", exact: true }).click();

  await page.getByRole("tab", { name: "Sau khi quét" }).click();
  const frame = page.frameLocator('[data-testid="scan-preview-frame"]');
  await expect(frame.locator(".pdf-preview")).toBeVisible();
  await expect(frame.getByRole("heading", { name: "Catalogue mùa hè" })).toBeVisible();
  await expect(frame.getByText("Bảng sản phẩm kèm giá")).toBeVisible();
  await expect(frame.getByText("Thông tin chi tiết cho khách hàng.")).toBeVisible();
  await expect(frame.locator(".pdf-thumbnail")).toHaveAttribute("src", "/pdf-default.png");
  await expect(frame.locator(".pdf-preview")).toHaveAttribute(
    "style",
    /--pdf-background:#2563eb;--pdf-button:#7c3aed/,
  );
});

test("smoke 10 form, validation bắt buộc và preview mobile", async ({
  page,
}) => {
  const types: Array<{ label: string; testId: string }> = [
    { label: "Trang web", testId: "content-form-url" },
    { label: "PDF", testId: "content-form-pdf" },
    { label: "Danh sách liên kết", testId: "content-form-links" },
    { label: "vCard", testId: "content-form-vcard" },
    { label: "Hình ảnh", testId: "content-form-gallery" },
    { label: "Thực đơn", testId: "content-form-menu" },
    { label: "Ứng dụng", testId: "content-form-app" },
    { label: "Phiếu giảm giá", testId: "content-form-coupon" },
    { label: "Wi‑Fi", testId: "content-form-wifi" },
    { label: "Social", testId: "content-form-social" },
  ];

  for (const type of types) {
    await openWizard(page);
    await page
      .getByRole("button", { name: new RegExp(`^${type.label}`) })
      .click();
    await page.getByRole("tab", { name: "Sau khi quét" }).click();
    await expect(page.getByTestId("preview-sample-badge")).toBeVisible();
    await expect(
      page.frameLocator('[data-testid="scan-preview-frame"]').locator("body"),
    ).toHaveAttribute("data-preview", "true");
    if (type.label === "Wi‑Fi") {
      const frameBody = page
        .frameLocator('[data-testid="scan-preview-frame"]')
        .locator("body");
      await expect(frameBody).toContainText("AnNhien Guest");
      await expect(frameBody).toContainText("Mật khẩu được bảo vệ");
      await expect(frameBody).not.toContainText("super-secret");
    }
    await next(page);
    await expect(page.getByTestId(type.testId)).toBeVisible();
    await next(page);
    await expect(page.getByTestId("wizard-errors")).toBeVisible();
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await openWizard(page);
  await expect(
    page.getByRole("button", { name: "Hiện xem trước" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hiện xem trước" }).click();
  await expect(page.getByLabel("Xem trước mã QR")).toBeVisible();
  await page.getByRole("tab", { name: "Sau khi quét" }).click();
  const mobileFrame = page.getByTestId("scan-preview-frame");
  await expect(mobileFrame).toBeVisible();
  await expect(mobileFrame).toHaveAttribute("sandbox", "allow-same-origin");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});

test("form Ứng dụng chỉ nhận link App Store và Google Play", async ({
  page,
}) => {
  await openWizard(page);
  await page.getByRole("button", { name: /^Ứng dụng/ }).click();
  await next(page);

  await expect(page.getByTestId("content-form-app")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Link tải ứng dụng", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Thêm link tải ứng dụng App Store hoặc Google Play vào trường bên dưới",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Amazon Appstore")).toHaveCount(0);
});

test("preview Website thay dữ liệu mẫu theo thời gian thực", async ({
  page,
}) => {
  await openWizard(page);
  const qrTab = page.getByRole("tab", { name: "Mã QR" });
  await qrTab.focus();
  await qrTab.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Sau khi quét" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const frame = page.frameLocator('[data-testid="scan-preview-frame"]');

  await expect(page.getByTestId("preview-sample-badge")).toBeVisible();
  await expect(frame.locator(".url")).toHaveText(
    "https://example.com/uu-dai-mua-he",
  );

  await next(page);
  await page
    .getByTestId("content-form-url")
    .getByRole("textbox")
    .fill("https://xqr.vn/khuyen-mai");

  await expect(frame.locator(".url")).toHaveText("https://xqr.vn/khuyen-mai");
  await expect(page.getByTestId("preview-sample-badge")).toHaveCount(0);
});
