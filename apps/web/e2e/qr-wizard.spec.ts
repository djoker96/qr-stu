import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createSession } from "@qr/auth";
import { schema } from "@qr/db";
import { ANALYTICS_CONSENT } from "../lib/ga4";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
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
    const [user] = await db.insert(schema.users).values({ emailVerifiedAt: new Date(), email }).returning();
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
  await context.setExtraHTTPHeaders({ "accept-language": "vi" });
  const sql = postgres(databaseUrl, { max: 1 });
  const db = drizzle(sql, { schema });
  try {
    const session = await createSession(db, userId);
    await context.addCookies([
      { name: "qr_session", value: session.token, url: baseURL },
      { name: "NEXT_LOCALE", value: "vi", url: baseURL },
      { name: ANALYTICS_CONSENT, value: "denied", url: baseURL },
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
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.actorUserId, userId));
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
  const modeAccordion = page.getByTestId("qr-mode-accordion");
  await expect(modeAccordion).not.toHaveAttribute("open", "");
  await modeAccordion.locator("summary").click();
  await expect(modeAccordion).toHaveAttribute("open", "");
  await modeAccordion.locator("summary").click();
  await expect(modeAccordion).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("wizard-navigation")).toHaveCount(1);
  await expect(page.getByTestId("wizard-navigation")).toBeVisible();
  await expect(
    page.getByTestId("wizard-navigation").getByRole("button", { name: "Tiếp tục", exact: true }),
  ).toHaveClass(/h-10/);
}

async function next(page: Page) {
  await page
    .getByTestId("wizard-navigation")
    .getByRole("button", { name: "Tiếp tục", exact: true })
    .click();
}

test("marketing entry preserves QR type through workspace selection", async ({ page }) => {
  for (const type of ["gallery", "wifi", "menu", "bio", "url"]) {
    await page.goto(`/workspaces?createQr=${type}`);
    await page.getByRole("main").getByRole("link", { name: /QR Wizard E2E/ }).click();
    await expect(page.getByTestId(`content-form-${type}`)).toBeVisible();
  }
});

test("tạo QR trên mobile trong dashboard và trên trang chủ", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  async function checkStepWizard(submitLabel: string) {
    const navigation = page.getByTestId("wizard-navigation");
    await expect(navigation).toHaveCount(1);
    await next(page);
    const url = page.getByRole("textbox", { name: "URL", exact: true });
    await url.fill("");
    await next(page);
    await expect(url).toHaveAttribute("aria-invalid", "true");
    await expect(url).toBeFocused();
    await expect(url).toBeInViewport();
    await url.fill("https://example.com");
    await next(page);
    await page.locator("label").filter({ hasText: /^Nền trong suốt$/ }).click();
    await expect(page.getByRole("switch", { name: "Nền trong suốt", exact: true })).toHaveAttribute("aria-checked", "true");
    await page.locator("label").filter({ hasText: /^Nền trong suốt$/ }).click();
    const transparentSwitch = page.getByRole("switch", { name: "Nền trong suốt", exact: true });
    await transparentSwitch.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    const switchBox = await transparentSwitch.boundingBox();
    await page.mouse.click(switchBox!.x + switchBox!.width / 2, switchBox!.y - 4);
    await expect(transparentSwitch).toHaveAttribute("aria-checked", "true");
    await transparentSwitch.click();
    await expect(page.getByRole("slider", { name: /Lề an toàn/ })).toHaveCSS("height", "44px");
    const color = page.getByRole("button", { name: "Màu QR", exact: true });
    await color.click();
    await page.getByRole("textbox", { name: "Mã hex", exact: true }).focus();
    await page.keyboard.press("Escape");
    await expect(color).toHaveAttribute("aria-expanded", "false");
    await expect(color).toBeFocused();
    await next(page);
    const currentStep = page.locator('[aria-current="step"]');
    await expect(currentStep).toContainText("Xác nhận");
    const stepBox = await currentStep.boundingBox();
    expect(stepBox!.x + stepBox!.width).toBeLessThanOrEqual(375);
    const name = page.getByRole("textbox", { name: "Tên mã QR", exact: false });
    await page.locator("label").filter({ hasText: "Tên mã QR" }).click();
    await expect(name).toBeFocused();
    await name.fill("");
    await navigation.getByRole("button", { name: submitLabel, exact: true }).click();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toBeFocused();
    await expect(name).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }

  await test.step("Wizard dashboard", async () => {
    await page.goto(`/workspaces/${workspaceId}/qr/new`);
    await expect(page.locator("main main")).toHaveCount(0);
    await page.getByRole("button", { name: "Mở menu điều hướng", exact: true }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
    await checkStepWizard("Tạo mã QR");
  });

  await test.step("Công cụ tạo QR trang chủ", async () => {
    await page.goto("/");
    await expect(page.locator("main main")).toHaveCount(0);
    const creator = page.getByRole("region", { name: "Tạo mã QR mới", exact: true });
    const navigation = creator.getByTestId("wizard-navigation");
    const updatePreview = creator.getByRole("button", { name: "Cập nhật bản xem trước", exact: true });
    await expect(navigation.or(updatePreview)).toBeVisible();

    if (await navigation.isVisible()) {
      await checkStepWizard("Tiếp tục");
      return;
    }

    const url = creator.getByRole("textbox", { name: "URL", exact: true });
    const saveDraft = creator.getByRole("button", { name: "Tiếp tục", exact: true });

    await expect(saveDraft).toBeDisabled();
    await url.fill("invalid-url");
    await updatePreview.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await updatePreview.click();
    await expect(url).toHaveAttribute("aria-invalid", "true");

    await url.fill("https://example.com");
    await updatePreview.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await updatePreview.click();
    await expect(url).not.toHaveAttribute("aria-invalid", "true");
    const preview = creator.locator("#preview-panel-qr").getByRole("img", { name: "Xem trước mã QR", exact: true });
    await expect(preview).toHaveAttribute("data-status", "ready");
    await expect(saveDraft).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  expect(consoleErrors).toEqual([]);
});

test("Bước 1 căn giữa loại QR và co giãn theo chiều rộng workspace", async ({ page }) => {
  await openWizard(page);
  const typeGrid = page.locator('[role="group"][aria-labelledby="qr-type-heading"]');
  const firstType = typeGrid.getByRole("button").first();
  await expect(typeGrid.locator('button span[class*="text-xs"]')).toHaveCount(0);
  expect(await firstType.evaluate((element) => getComputedStyle(element).textAlign)).toBe("center");

  for (const [width, columns] of [[320, 1], [768, 2], [1024, 2], [1440, 4]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect(typeGrid).toBeVisible();
    expect(
      await typeGrid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length),
    ).toBe(columns);
  }
});

test("UTM ở Bước 2 đồng bộ URL và lưu cùng QR", async ({ page }) => {
  await openWizard(page);
  await next(page);
  const urlInput = page.getByRole("textbox", { name: "URL", exact: true });
  const builder = page.getByTestId("utm-builder");
  const source = builder.getByRole("textbox", { name: "Nguồn (utm_source)", exact: true });
  await expect(builder).not.toHaveAttribute("open", "");
  await builder.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(source).toBeVisible();
  await urlInput.fill("");
  await expect(source).toBeDisabled();
  await expect(builder).toContainText("Nhập URL HTTP/HTTPS hợp lệ");
  await urlInput.fill("https://example.com/sale?ref=qr&utm_source=old&utm_source=duplicate#offers");
  await expect(source).toHaveValue("old");
  await source.fill("facebook");
  await builder.getByRole("textbox", { name: "Chiến dịch (utm_campaign)", exact: true }).fill("Ưu đãi + 50%");
  const expected = "https://example.com/sale?ref=qr&utm_source=facebook&utm_campaign=%C6%AFu+%C4%91%C3%A3i+%2B+50%25#offers";
  await expect(urlInput).toHaveValue(expected);
  await expect(builder.getByRole("textbox", { name: "URL kết quả", exact: true })).toHaveValue(expected);
  await source.fill("");
  expect(new URL(await urlInput.inputValue()).searchParams.has("utm_source")).toBe(false);
  await source.fill("facebook");
  const finalUrl = await urlInput.inputValue();

  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = await builder.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    expect(await builder.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await builder.locator("summary").click();
  await expect(urlInput).toHaveValue(finalUrl);
  await next(page);
  await page.getByTestId("wizard-navigation").getByRole("button", { name: "Quay lại", exact: true }).click();
  await expect(builder).toHaveAttribute("open", "");
  await expect(source).toHaveValue("facebook");
  await next(page);
  await next(page);
  await expect(builder).toHaveCount(0);
  await page.getByTestId("confirm-step").locator("input").first().fill("UTM E2E");
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === "POST" && response.url().endsWith(`/api/workspaces/${workspaceId}/qr`),
  );
  await page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true }).click();
  const response = await responsePromise;
  expect(response.ok()).toBeTruthy();
  expect(response.request().postDataJSON().content.url).toBe(finalUrl);
  const created = await response.json();
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const db = drizzle(sql, { schema });
    const saved = await db.query.qrCodes.findFirst({ where: eq(schema.qrCodes.id, created.id) });
    expect(saved?.content).toMatchObject({ url: finalUrl });
  } finally {
    await sql.end();
  }
});

test("chọn logo social mặc định để lưu cùng QR workspace", async ({ page }) => {
  await openWizard(page);
  await next(page);
  await page
    .getByTestId("content-form-url")
    .getByRole("textbox")
    .fill("https://example.com/default-logo");
  await next(page);

  const logoOptions = page.getByTestId("default-logo-options");
  await expect(logoOptions.getByRole("button")).toHaveCount(15);
  await expect(logoOptions.getByRole("button").first()).toHaveAccessibleName("QR STUDIO");
  const logo = page.locator('[data-design-section="logo"]');
  await logo.locator('input[type="file"]').setInputFiles("public/social/instagram.svg");
  await expect(logo.getByRole("slider")).toBeVisible();
  // Keep the replacement request pending until the navigation is locked.
  const replacement = page.waitForRequest(`**/api/workspaces/${workspaceId}/files`);
  let release!: () => void;
  const ready = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/workspaces/${workspaceId}/files`, async (route) => {
    await ready;
    await route.continue();
  }, { times: 1 });
  const uploadPromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith(`/api/workspaces/${workspaceId}/files`),
  );
  const facebook = logoOptions.getByRole("button", { name: "Facebook", exact: true });
  await facebook.click();
  await replacement;
  try {
    await expect(page.getByTestId("wizard-navigation").getByRole("button", { name: "Tiếp tục", exact: true })).toBeDisabled();
  } finally {
    release();
  }
  const uploadResponse = await uploadPromise;
  expect(uploadResponse.ok()).toBeTruthy();
  const uploaded = (await uploadResponse.json()) as { file: { id: string } };
  await expect(facebook).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-qr-renderer]")).toHaveAttribute("data-status", "ready");
  await expect(page.locator("[data-qr-renderer] svg svg")).toBeAttached();

  await next(page);
  await page.getByTestId("confirm-step").locator("input").first().fill("Default logo E2E");
  const createResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith(`/api/workspaces/${workspaceId}/qr`),
  );
  await page
    .getByTestId("wizard-navigation")
    .getByRole("button", { name: "Tạo mã QR", exact: true })
    .click();
  const createResponse = await createResponsePromise;
  expect(createResponse.ok()).toBeTruthy();
  expect(createResponse.request().postDataJSON()).toMatchObject({
    design: { logoFileId: uploaded.file.id },
  });
});

test("tạo QR có ảnh riêng chỉ tải tệp khi xác nhận và không tải trùng khi thử lại", async ({ page }) => {
  test.setTimeout(90_000);
  await openWizard(page);
  await next(page);
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/design");
  await next(page);
  const backgrounds = page.locator('[data-design-section="backgrounds"]');
  const logo = page.locator('[data-design-section="logo"]');
  const calls: string[] = [];
  const endpoint = `/api/workspaces/${workspaceId}`;
  await page.route(`**${endpoint}/files`, async (route) => {
    calls.push(route.request().method());
    if (calls.length === 2) await route.abort();
    else await route.continue();
  });
  await backgrounds.locator('input[type="file"]').setInputFiles("public/marketing/home/gallery/koi.webp");
  await backgrounds.getByRole("slider").fill("58");
  await logo.locator('input[type="file"]').setInputFiles("public/social/facebook.svg");
  await logo.getByRole("slider").fill("23");
  await expect(page.locator('[data-qr-background="custom"] image')).toHaveAttribute("opacity", "0.58");
  await expect(page.locator("[data-qr-renderer] svg svg")).toBeAttached();
  await next(page);
  await page.getByTestId("confirm-step").locator("input").first().fill("QR ảnh riêng");
  expect(calls).toHaveLength(0);
  const save = page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true });
  await save.click();
  await expect(page.getByTestId("wizard-errors")).toContainText("Chưa tải được ảnh", { timeout: 15_000 });
  expect(calls).toHaveLength(2);
  await page.route(`**${endpoint}/qr`, route => route.fulfill({ status: 503, json: { error: "unavailable" } }), { times: 1 });
  await save.click();
  await expect(page.getByTestId("wizard-errors")).toContainText("Không thể tạo mã QR");
  const response = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith(endpoint + "/qr"));
  await save.click();
  const created = await response;
  expect(created.ok()).toBeTruthy();
  expect(calls).toHaveLength(3);
  const body = created.request().postDataJSON();
  expect(body.design).toMatchObject({
    backgroundFileId: expect.any(String), logoFileId: expect.any(String), backgroundOpacity: 58, logoSize: 0.23,
  });
  expect(body.design.backgroundTemplate).toBeUndefined();
  expect(JSON.stringify(body)).not.toContain("data:image");
  await page.getByTestId("qr-created-modal").getByRole("link", { name: "Mở trang chi tiết" }).click();
  await expect(page).toHaveURL(new RegExp(`/qr/${(await created.json()).id}$`), { timeout: 15_000 });
  await page.reload();
  const card = page.locator('[data-slot="card"]').filter({ hasText: "Tải QR xuống" });
  await expect(card.locator('[data-qr-background="custom"] image')).toHaveAttribute("opacity", "0.58");
  await expect(card.locator("svg svg")).toBeAttached();
  const event = page.waitForEvent("download");
  await card.getByRole("button", { name: "SVG", exact: true }).click();
  const svg = await readFile((await (await event).path())!, "utf8");
  expect(svg).toContain("data:image/jpeg;base64,");
  expect(svg).toContain('data-qr-background="custom"');
  expect(svg).not.toContain("/api/files/");
});

test("lưu nền 3D và độ mờ trong workspace rồi tải SVG độc lập từ trang chi tiết", async ({ page }) => {
  await openWizard(page);
  await next(page);
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/koi");
  await next(page);
  const backgrounds = page.locator('[data-design-section="backgrounds"]');
  await backgrounds.getByRole("button", { name: "Nền Cá Koi" }).click();
  await backgrounds.getByRole("slider", { name: "Độ mờ nền" }).fill("62");
  await expect(page.locator('[data-qr-background="koi"] image')).toHaveAttribute("opacity", "0.62");
  await next(page);
  await page.getByTestId("confirm-step").locator("input").first().fill("Koi E2E");
  const response = page.waitForResponse((r) =>
    r.request().method() === "POST" && r.url().endsWith(`/api/workspaces/${workspaceId}/qr`),
  );
  await page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true }).click();
  const created = await response;
  expect(created.ok()).toBeTruthy();
  expect(created.request().postDataJSON().design).toMatchObject({ backgroundTemplate: "koi", backgroundOpacity: 62 });
  await page.getByTestId("qr-created-modal").getByRole("link", { name: "Mở trang chi tiết" }).click();
  await expect(page).toHaveURL(new RegExp(`/qr/${(await created.json()).id}$`));
  await page.reload();
  const card = page.locator('[data-slot="card"]').filter({ hasText: "Tải QR xuống" });
  await expect(card.locator('[data-qr-background="koi"] image')).toHaveAttribute("opacity", "0.62");
  const event = page.waitForEvent("download");
  await card.getByRole("button", { name: "SVG", exact: true }).click();
  const svg = await readFile((await (await event).path())!, "utf8");
  expect(svg).toContain('data-qr-background="koi"');
  expect(svg).toContain("data:image/jpeg;base64,");
  expect(svg).not.toContain("/marketing/home/gallery/");
});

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
    await expect(renderer.locator('svg [data-qr-caption="true"]')).toHaveAttribute("aria-label", "QUÉT MÃ QR");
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
  await page.getByRole("switch", { name: "Nền trong suốt", exact: true }).click();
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
  await expect(page.getByTestId("qr-export-section")).toHaveCount(0);
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith(`/api/workspaces/${workspaceId}/qr`),
  );
  await page
    .getByTestId("wizard-navigation")
    .getByRole("button", { name: "Tạo mã QR", exact: true })
    .click();
  const createResponse = await responsePromise;
  expect(createResponse.ok()).toBeTruthy();
  const created = (await createResponse.json()) as {
    id: string;
    slug: string;
    qrData: string;
  };
  await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/qr/new$`));
  const modal = page.getByTestId("qr-created-modal");
  await expect(modal).toBeVisible();
  await expect(
    modal.getByRole("heading", { name: "Mã QR đã được tạo thành công" }),
  ).toBeVisible();
  const modalExport = modal.getByTestId("qr-export-section");
  for (const format of ["PNG", "JPEG", "SVG", "PDF", "EPS", "IN ẤN"])
    await expect(
      modalExport.getByRole("button", { name: format, exact: true }),
    ).toBeVisible();
  const modalSize = modalExport.getByRole("group", {
    name: "Kích thước tải xuống",
  });
  expect(await modalSize.getByRole("button").allTextContents()).toEqual([
    "512×512",
    "1024×1024",
    "2048×2048",
    "4096×4096",
  ]);
  await expect(
    modalSize.getByRole("button", { name: "1024×1024", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  const downloadPromise = page.waitForEvent("download");
  await modalExport.getByRole("button", { name: "SVG", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("QR-STU_Website_E2E.svg");
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  expect(await readFile(downloadPath!, "utf8")).toContain("QUÉT ƯU ĐÃI");

  for (const format of ["PNG", "JPEG"] as const) {
    const rasterDownloadPromise = page.waitForEvent("download");
    await modalExport.getByRole("button", { name: format, exact: true }).click();
    const rasterDownload = await rasterDownloadPromise;
    const rasterPath = await rasterDownload.path();
    expect(rasterPath).toBeTruthy();
    const bytes = await readFile(rasterPath!);
    if (format === "PNG")
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    else expect(bytes.subarray(0, 2).toString("hex")).toBe("ffd8");
  }

  const epsDownloadPromise = page.waitForEvent("download");
  await modalExport.getByRole("button", { name: "EPS", exact: true }).click();
  const epsDownload = await epsDownloadPromise;
  expect(epsDownload.suggestedFilename()).toBe("QR-STU_Website_E2E.eps");
  const epsPath = await epsDownload.path();
  expect(epsPath).toBeTruthy();
  const eps = await readFile(epsPath!, "utf8");
  expect(eps).toContain("EPSF-3.0");
  expect(eps).toContain("%%LanguageLevel: 3");
  expect(eps).toContain("%%BoundingBox: 0 0 1024 1024");
  expect(eps).not.toContain("/ImageType 1");
  expect(eps).not.toContain("DCTDecode");
  await expect(modal.getByTestId("qr-export-notice")).toContainText("EPS không hỗ trợ độ trong suốt");

  const exportUrl = `**/api/workspaces/${workspaceId}/qr/${created.id}/export`;
  await page.route(exportUrl, route => route.fulfill({ status: 503, json: { error: "qr_export_converter_unavailable" } }));
  await modalExport.getByRole("button", { name: "PDF", exact: true }).click();
  await expect(modal.getByTestId("qr-export-errors")).toContainText("Máy chủ chưa sẵn sàng để xuất PDF/EPS");
  await expect(modalExport.getByRole("button", { name: "PDF", exact: true })).toBeEnabled();
  await page.unroute(exportUrl);

  const pdfDownloadPromise = page.waitForEvent("download");
  await modalExport.getByRole("button", { name: "PDF", exact: true }).click();
  const pdfDownload = await pdfDownloadPromise;
  expect(pdfDownload.suggestedFilename()).toBe("QR-STU_Website_E2E.pdf");
  const pdf = (await readFile((await pdfDownload.path())!)).toString("latin1");
  expect(pdf).toContain("%PDF-");
  expect(pdf).toContain("/MediaBox [ 0 0 1024 1024 ]");
  expect(pdf).not.toContain("/Subtype /Image");
  await expect(modal.getByTestId("qr-export-errors")).toHaveCount(0);

  const internal = await page.request.get(`/api/internal/qr/${created.slug}`, {
    headers: { "x-internal-secret": internalSecret },
  });
  expect(internal.ok()).toBeTruthy();
  expect(await internal.json()).toMatchObject({
    destination: "https://example.com/offer",
  });

  await modal.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/qr/new$`));
  const createdSuccess = page.getByTestId("created-qr-success");
  await createdSuccess.getByRole("button", { name: "Xuất file", exact: true }).click();
  await expect(modal).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/qr/new$`));
  await createdSuccess.getByRole("button", { name: "Xuất file", exact: true }).click();
  await expect(modal).toBeVisible();
  const modalBox = await modal.boundingBox();
  expect(modalBox).toBeTruthy();
  await page.mouse.click(Math.max(1, modalBox!.x - 8), modalBox!.y + 8);
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/qr/new$`));
  await createdSuccess.getByRole("button", { name: "Xuất file", exact: true }).click();
  await expect(modal).toBeVisible();
  await modal.getByRole("link", { name: "Mở trang chi tiết", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/qr/${created.id}$`));
  const downloadTitle = page.getByText("Tải QR xuống", { exact: true });
  const previewCard = page.locator('[data-slot="card"]').filter({ has: downloadTitle });
  const detailPreview = previewCard.getByRole("img", { name: "Xem trước mã QR", exact: true });
  await expect(detailPreview).toBeVisible();
  await expect(detailPreview).toHaveAttribute("data-status", "ready");
  await expect(detailPreview.locator("svg").first()).toBeVisible();
  await expect(page.getByText("Dynamic · Trang web", { exact: true })).toBeVisible();

  const downloadPanel = downloadTitle.locator("..");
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

  await page.route(exportUrl, route => route.fulfill({ status: 504, json: { error: "qr_export_timeout" } }));
  await downloadPanel.getByRole("button", { name: "EPS", exact: true }).click();
  await expect(downloadPanel.getByTestId("qr-export-errors")).toContainText("mất quá nhiều thời gian");
  await expect(downloadPanel.getByRole("button", { name: "EPS", exact: true })).toBeEnabled();
  await page.unroute(exportUrl);
  const detailEpsPromise = page.waitForEvent("download");
  await downloadPanel.getByRole("button", { name: "EPS", exact: true }).click();
  const detailEps = await detailEpsPromise;
  expect(detailEps.suggestedFilename()).toBe("QR-STU_Website_E2E.eps");
  expect(await readFile((await detailEps.path())!, "utf8")).toContain("%%BoundingBox: 0 0 512 512");
  await expect(downloadPanel.getByTestId("qr-export-errors")).toHaveCount(0);
  await expect(downloadPanel.getByTestId("qr-export-notice")).toContainText("EPS không hỗ trợ độ trong suốt");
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
  await page
    .getByTestId("wizard-navigation")
    .getByRole("button", { name: "Tạo mã QR", exact: true })
    .click();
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
  await expect(page.getByTestId("qr-created-modal")).toBeVisible();
  await expect(
    page
      .getByTestId("qr-created-modal")
      .getByRole("heading", { name: "Mã QR đã được tạo thành công" }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/p/${created.id}`);
  await expect(page.getByRole("heading", { name: "Kênh Acme" })).toBeVisible();
  const links = page.locator(".link-card");
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toContainText("Cửa hàng");
  await expect(links.nth(1)).toContainText("Trang chủ");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});

test("tạo BIO & VCard với liên hệ, màu, social và liên kết động trong preview", async ({
  page,
}) => {
  await openWizard(page);
  await page.getByRole("button", { name: /^BIO & VCard/ }).click();
  await next(page);

  const form = page.getByTestId("content-form-bio");
  await form.getByPlaceholder("Xuân Anh").fill("Xuân Anh");
  await form.getByPlaceholder("Nhà sáng tạo nội dung.").fill("Nhà sáng tạo nội dung.");
  await form.getByPlaceholder("Lorem ipsum dolor sit amet...").fill("Mô tả hồ sơ BIO");
  await form.getByPlaceholder("+84 96 8888 1996").fill("+84 96 8888 1996");
  await form.getByPlaceholder("contact@qrstudio.com").fill("contact@qrstudio.com");
  await form.getByPlaceholder("L7-22 Đại Kim, Hoàng Mai, Hà Nội").fill("L7-22 Đại Kim, Hoàng Mai, Hà Nội");
  await form.getByLabel("Website", { exact: true }).fill("https://qrstudio.com");

  await form.getByRole("button", { name: "Màu nền nút liên hệ" }).click();
  await form.getByRole("button", { name: "#2563eb", exact: true }).click();
  await form.getByRole("button", { name: "Màu icon liên hệ" }).click();
  await form.getByRole("button", { name: "#ffffff", exact: true }).click();

  await form.getByRole("button", { name: "Thêm thông tin" }).click();
  await form.getByLabel("Nhãn thông tin 1").fill("Mã số thuế");
  await form.getByLabel("thông tin 1", { exact: true }).fill("0123456789");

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
    { label: "BIO & VCard", testId: "content-form-bio" },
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
    if (type.label === "Trang web") {
      await expect(page.getByTestId("preview-sample-badge")).toHaveCount(0);
    } else {
      await expect(page.getByTestId("preview-sample-badge")).toBeVisible();
    }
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
    if (type.label !== "Trang web")
      await expect(page.getByTestId("utm-builder")).toHaveCount(0);
    if (type.label === "Trang web") {
      const url = page.getByTestId(type.testId).getByRole("textbox");
      await expect(url).toHaveValue("https://qr-stu.com");
      await url.fill("");
    }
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

  await expect(page.getByTestId("preview-sample-badge")).toHaveCount(0);
  await expect(frame.locator(".url")).toHaveText(
    "https://qr-stu.com/",
  );

  await next(page);
  await page
    .getByTestId("content-form-url")
    .getByRole("textbox")
    .fill("https://xqr.vn/khuyen-mai");

  await expect(frame.locator(".url")).toHaveText("https://xqr.vn/khuyen-mai");
  await expect(page.getByTestId("preview-sample-badge")).toHaveCount(0);
});

test("wizard keyboard moves focus and validates revisited content before jumping ahead", async ({ page }) => {
  await openWizard(page);
  const navigation = page.getByTestId("wizard-navigation");
  const forward = navigation.getByRole("button", { name: "Tiếp tục" });
  await forward.press("Enter");
  const step = page.getByRole("region", { name: "Nội dung", exact: true });
  await expect(step).toBeFocused();
  const url = step.getByRole("textbox", { name: "URL", exact: true });
  await url.fill("https://example.com/new");
  await forward.press("Enter");
  await expect(page.getByRole("region", { name: "Thiết kế", exact: true })).toBeFocused();
  await navigation.getByRole("button", { name: "Quay lại" }).press("Enter");
  await expect(url).toHaveValue("https://example.com/new");
  await url.fill("");
  await page.getByRole("button", { name: /Thiết kế.*Màu/ }).press("Enter");
  await expect(url).toBeFocused();
  await expect(url).toHaveAttribute("aria-invalid", "true");
});

test.describe("wizard touch", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 780 }, contextOptions: { reducedMotion: "reduce" } });
  test("opens a reachable preview and returns to the same edit", async ({ page }) => {
    await page.goto(`/workspaces/${workspaceId}/qr/new?type=url`);
    const url = page.getByRole("textbox", { name: "URL", exact: true });
    await url.fill("https://example.com/mobile");
    const show = page.getByTestId("wizard-navigation").getByRole("button", { name: "Hiện xem trước" });
    await expect(show).toBeInViewport();
    const back = page.getByTestId("wizard-navigation").getByRole("button", { name: "Quay lại" });
    const consent = page.getByRole("button", { name: "Tùy chọn phân tích" });
    await expect(consent).toBeVisible();
    const backBox = (await back.boundingBox())!;
    const cookieBox = (await consent.boundingBox())!;
    expect(cookieBox.y).toBeGreaterThanOrEqual(backBox.y + backBox.height);
    await show.tap();
    const dialog = page.getByRole("dialog", { name: "Xem trước trực tiếp" });
    await expect(dialog).toBeInViewport();
    await dialog.getByRole("tab", { name: "Sau khi quét" }).tap();
    await expect(dialog.frameLocator("iframe").locator(".url")).toHaveText("https://example.com/mobile");
    expect(await dialog.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.id))).toEqual([]);
    await dialog.getByRole("button", { name: "Ẩn xem trước" }).tap();
    await expect(dialog).toBeHidden();
    await expect(url).toHaveValue("https://example.com/mobile");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test("Smart Link restores protected routing options into a workspace and publishes the scan policy", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.getByRole("tab", { name: "Liên kết thông minh" }).click();
  const tool = page.getByTestId("smartlink-tool");
  const dialog = page.getByRole("dialog");
  const save = () => dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await tool.getByLabel("URL", { exact: true }).fill("https://example.com/offer?utm_source=print#details");
  await tool.getByRole("button", { name: "Hết hạn" }).click();
  await dialog.getByLabel("Bắt đầu lúc").fill("2020-01-01T08:00");
  await dialog.getByLabel("Hết hạn lúc").fill("2099-01-10T20:00");
  await dialog.getByLabel("Số lượt quét tối đa").fill("2");
  await dialog.getByLabel("URL dự phòng").fill("https://example.com/end");
  await save();
  await tool.getByRole("button", { name: "Đích đến" }).click();
  await dialog.getByRole("button", { name: "Thêm quy tắc" }).click();
  await dialog.getByLabel("URL đích").fill("https://example.com/mobile");
  await dialog.getByLabel("Ngôn ngữ").fill("vi");
  await save();
  await tool.getByRole("button", { name: "Mật khẩu" }).click();
  const password = "test-only-" + Date.now();
  await dialog.getByLabel("Mật khẩu truy cập").fill(password);
  await dialog.getByRole("button", { name: "Đặt mật khẩu" }).click();
  await tool.getByRole("button", { name: "Tạo liên kết thông minh" }).click();
  await expect(page).toHaveURL(/workspaces\?resumeQr=1/, { timeout: 15000 });
  await page.getByRole("main").getByRole("link", { name: /QR Wizard E2E/ }).click();
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click({ timeout: 15000 });
  const confirm = page.getByTestId("confirm-step");
  await expect(confirm.getByLabel("Mật khẩu truy cập")).toHaveValue("");
  await expect(confirm.getByLabel("URL đích", { exact: true })).toHaveValue("https://example.com/mobile");
  const create = page.getByTestId("wizard-navigation").getByRole("button", { name: "Tạo mã QR", exact: true });
  await create.click();
  await expect(page.getByTestId("wizard-errors")).toContainText("mật khẩu");
  await confirm.getByLabel("Mật khẩu truy cập").fill(password);
  const pending = page.waitForResponse(res => res.request().method() === "POST" && res.url().endsWith(`/api/workspaces/${workspaceId}/qr`));
  await create.click();
  const response = await pending;
  expect(response.ok()).toBeTruthy();
  const { slug, qrData } = await response.json();
  expect(new URL(qrData).pathname).toBe("/" + slug);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toBeNull();
  const path = "/api/internal/qr/" + slug;
  const headers = { "x-internal-secret": internalSecret };
  const policy = await page.request.get(path, { headers });
  expect(policy.ok()).toBeTruthy();
  const { startsAt, expiresAt, destination, rules, scanLimit, fallback } = await policy.json();
  const asUTC = (value: string) => page.evaluate(input => new Date(input).toISOString(), value);
  expect({ startsAt, expiresAt, destination, rules, scanLimit, fallback }).toEqual({
    startsAt: await asUTC("2020-01-01T08:00"), expiresAt: await asUTC("2099-01-10T20:00"),
    destination: "https://example.com/offer?utm_source=print#details",
    rules: [{ conditions: { devices: ["mobile"], languages: ["vi"] }, destination: "https://example.com/mobile" }],
    scanLimit: 2, fallback: "https://example.com/end",
  });
  expect((await page.request.post(path, { headers, data: { password: "incorrect" } })).status()).toBe(401);
  expect((await page.request.post(path, { headers, data: { password } })).ok()).toBe(true);
});
