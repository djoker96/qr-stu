import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page, context, baseURL }) => {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await context.addCookies([{ name: "qr_analytics_consent_v2", value: "denied", url: baseURL! }]);
});

const left = (page: Page, selector: string) => page.locator(selector).first().evaluate((element) => {
  const style = getComputedStyle(element);
  return Math.round(element.getBoundingClientRect().left + parseFloat(style.paddingLeft));
});

test("the phone preview dock never covers the link field and stays inside the tool", async ({ page }) => {
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(size);
    await page.goto("/");
    const dock = page.locator(".public-qr-preview").first();
    const input = page.getByTestId("content-form-url").getByRole("textbox");
    await input.fill("https://example.com/menu");
    const [dockBox, inputBox] = [(await dock.boundingBox())!, (await input.boundingBox())!];
    expect(inputBox.y + inputBox.height, `${size.width}px`).toBeLessThanOrEqual(dockBox.y);
    await expect(dock.getByRole("button", { name: "Lưu và đăng nhập" })).toBeInViewport();
    await page.locator("#cach-tao-qr").evaluate((element) => element.scrollIntoView());
    await expect(dock).not.toBeInViewport();
  }
});

test("content type labels never run into each other", async ({ page }) => {
  await page.goto("/");
  const buttons = page.locator("[data-public-editor]").getByRole("group", { name: "Nội dung liên kết" }).getByRole("button");
  for (const width of [320, 375, 768, 1024, 1060, 1120, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => buttons.evaluateAll((items) => {
      const text = items.map((item) => {
        const range = document.createRange();
        range.selectNodeContents(item.querySelector("span:last-of-type") ?? item);
        return range.getBoundingClientRect();
      });
      return Math.min(...text.slice(1).map((box, index) => box.left - text[index]!.right));
    }), `${width}px`).toBeGreaterThanOrEqual(4);
  }
});

test("phones show six QR types until the visitor asks for the rest", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const cards = page.locator("#loai-ma-qr article");
  await expect(cards).toHaveCount(21);
  await expect(cards.filter({ visible: true })).toHaveCount(6);
  await page.getByRole("button", { name: "Xem tất cả 21 loại" }).click();
  await expect(cards.filter({ visible: true })).toHaveCount(21);
  await expect(cards.nth(6).getByRole("link")).toBeFocused();
  const bodies = await cards.locator("p").allTextContents();
  expect(new Set(bodies).size).toBe(bodies.length);
});

test("header, content and footer share one frame", async ({ page }) => {
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/pricing", "/qr-code-menu", "/guides", "/about"]) {
      await page.goto(route);
      const edges = [await left(page, "header > div"), await left(page, "main .site-container"), await left(page, "footer > div")];
      expect(new Set(edges).size, `${route} ${width}px: ${edges}`).toBe(1);
    }
  }
});

test("the comparison table fits a phone and plan buttons line up", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/qr-code-menu");
  const table = page.getByRole("region", { name: "Chọn PDF hay QR Menu" });
  expect(await table.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/pricing");
  const buttons = page.locator("#marketing-pricing-monthly-panel article > a");
  await expect(buttons).toHaveCount(3);
  const tops = await buttons.evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test("every public FAQ row shows that it opens", async ({ page }) => {
  for (const route of ["/", "/pricing", "/qr-code-menu", "/tao-ma-qr-mien-phi"]) {
    await page.goto(route);
    const rows = page.locator("main summary");
    expect(await rows.count(), route).toBeGreaterThan(0);
    await expect(rows.locator("svg"), route).toHaveCount(await rows.count());
  }
});

test("keyboard focus is visible on the header theme and language buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/pricing");
  await page.getByRole("banner").getByRole("link", { name: "Bảng giá", exact: true }).focus();
  for (const name of [/^Chọn giao diện/, /^Chọn ngôn ngữ/]) {
    await page.keyboard.press("Tab");
    const button = page.getByRole("banner").getByRole("button", { name });
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS("outline-style", "solid");
  }
});

test("the header offers pricing and sign-in, and a dead link leads home first", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Bảng giá", exact: true })).toHaveAttribute("href", "/pricing");
  await expect(header.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();

  const response = await page.goto("/khong-co-trang-nay");
  expect(response!.status()).toBe(404);
  await expect(page.locator("main a").first()).toHaveAttribute("href", /^\/(en)?$/);
});
