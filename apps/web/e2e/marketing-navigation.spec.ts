import { expect as baseExpect, test, type Locator, type Page } from "@playwright/test";

test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1440, height: 900 }, locale: "vi-VN" });
const expect = baseExpect.configure({ timeout: 15_000 });

const button = (page: Page, name: string) => page.locator("header").first().getByRole("button", { name, exact: true });
const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
const box = async (locator: Locator) => (await locator.boundingBox())!;

async function visit(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
}

async function settled(locator: Locator) {
  await locator.evaluate(async el => {
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(el.getAnimations({ subtree: true }).map(animation => animation.finished));
  });
}

test("the three triggers share one anchored menu, even when the pointer moves directly between them", async ({ page }) => {
  await visit(page);
  const menu = page.getByRole("menu");
  const creator = button(page, "Tạo mã QR");
  const before = await box(creator);
  await creator.hover();
  await expect(item(page, "Mạng xã hội")).toBeVisible();
  await settled(menu);
  const id = await menu.getAttribute("id");
  const anchor = await box(menu);
  for (const [trigger, link] of [["Tính năng", "QR PDF"], ["Mẫu", "Tất cả thiết kế mã QR"], ["Tạo mã QR", "Mạng xã hội"]] as const) {
    await button(page, trigger).hover();
    await expect(item(page, link)).toBeVisible();
    await expect(menu).toHaveCount(1);
    await expect(menu).toHaveAttribute("id", id!);
    await expect(button(page, trigger)).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator('header nav [aria-expanded="true"]')).toHaveCount(1);
    await expect.poll(async () => (await box(menu)).y).toBeCloseTo(anchor.y, 0);
    expect((await box(menu)).x).toBeCloseTo(anchor.x, 0);
    expect(await box(creator)).toEqual(before);
  }
  await page.mouse.move(20, 780);
  await expect(menu).toBeHidden();
});

test("the bottom edge eases between the full menu and compact templates", async ({ page }) => {
  await visit(page);
  const menu = page.getByRole("menu");
  await button(page, "Tính năng").hover();
  await expect(item(page, "QR PDF")).toBeVisible();
  await settled(menu);
  const start = await box(menu);
  const heights = await menu.evaluateHandle(el => {
    const changes: number[] = [];
    // Sample the browser's height transition even when CI drops every intermediate frame.
    const observer = new MutationObserver(() => {
      for (const animation of el.getAnimations()) {
        if (!(animation instanceof CSSTransition) || animation.transitionProperty !== "height") continue;
        observer.disconnect();
        animation.currentTime = Number(animation.effect!.getTiming().duration) / 3;
        changes.push(el.getBoundingClientRect().height);
        break;
      }
    });
    observer.observe(el, { attributes: true, childList: true, subtree: true });
    return { changes, observer };
  });
  await button(page, "Mẫu").hover();
  await expect(item(page, "Tất cả thiết kế mã QR")).toBeVisible();
  await settled(menu);
  const end = await box(menu);
  const samples = await heights.evaluate(({ changes, observer }) => {
    observer.disconnect();
    return changes;
  });
  expect(end.height).toBeLessThan(start.height);
  expect(samples.some(height => height > end.height + 1 && height < start.height - 1)).toBe(true);
  expect(end.y).toBe(start.y);
  expect(end.x).toBe(start.x);
});

test("arrow keys move into the chosen category and back without changing it", async ({ page }) => {
  await visit(page);
  const trigger = button(page, "Tạo mã QR");
  await trigger.press("Enter");
  await expect(item(page, "Link và nội dung")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const social = item(page, "Mạng xã hội");
  await expect(social).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "Công cụ tạo mã QR Facebook")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(item(page, "Công cụ tạo mã QR TikTok")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(social).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("menu")).toBeHidden();
});

test("a stationary pointer does not change the keyboard selection when the menu scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await visit(page);
  await page.mouse.move(210, 430);
  await button(page, "Tạo mã QR").press("Enter");
  const menu = page.getByRole("menu");
  await expect(item(page, "Link và nội dung")).toBeFocused();
  await settled(menu);
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowDown");
  await expect(menu.locator('[aria-current="true"]')).toHaveText("Hướng dẫn");
  await page.keyboard.press("ArrowRight");
  await expect(menu.locator('a[href="/guides"]')).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(menu.locator('[aria-current="true"]')).toBeFocused();
  await expect(menu.locator('[aria-current="true"]')).toHaveText("Hướng dẫn");
});

test("diagonal travel to a lower link keeps the chosen category open", async ({ page }) => {
  await visit(page);
  await button(page, "Tạo mã QR").hover();
  await item(page, "Mạng xã hội").hover();
  const video = item(page, "Công cụ tạo mã QR YouTube");
  await expect(video).toBeVisible();
  await settled(page.getByRole("menu"));
  const dest = await box(video);
  await page.mouse.move(dest.x + dest.width * 0.45, dest.y + dest.height / 2, { steps: 23 });
  await expect(video).toBeVisible();
  await page.mouse.down();
  await page.mouse.up();
  await expect(page).toHaveURL(/\/guides\/youtube-video-qr-code$/);
});

test("English navigation links go to published tools and guides", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("button", { name: "Decline", exact: true }).click();
  await button(page, "Create a QR code").press("Enter");
  const gallery = item(page, "Images QR code generator");
  await expect(gallery).toBeVisible();
  expect.soft(await gallery.getAttribute("href")).toBe("/en/guides/qr-code-image-gallery");
  await item(page, "Google tools").click();
  const reviews = item(page, "Google Reviews QR code generator");
  await expect(reviews).toBeVisible();
  expect.soft(await reviews.getAttribute("href")).toBe("/en?type=url#tao-qr");
  await expect(page.getByRole("navigation", { name: "Create a QR code" }).getByRole("menu")).toBeVisible();
});

test("switching categories moves just the selection and links, leaving feature cards in place", async ({ page }) => {
  await visit(page);
  await button(page, "Tính năng").press("Enter");
  const card = item(page, "Thiết kế mã QR tùy chỉnh");
  const menu = page.getByRole("menu");
  await expect(card).toBeVisible();
  await settled(menu);
  const before = await box(card);
  const start = await box(menu);
  const motion = await menu.evaluate(async el => {
    const categories = el.querySelectorAll<HTMLElement>('[role="menuitem"]:not(a)');
    const row = categories[2]!;
    row.focus();
    await new Promise(requestAnimationFrame);
    const animations = el.getAnimations({ subtree: true });
    const moving = animations.map(animation => (animation.effect as KeyframeEffect).getKeyframes());
    await Promise.allSettled(animations.map(animation => animation.finished));
    return moving;
  });
  expect(motion.filter(frames => frames.some(frame => frame.transform))).toHaveLength(2);
  await expect(item(page, "Theo dõi và phân tích")).toBeFocused();
  await expect(item(page, "QR PDF")).toBeHidden();
  expect(await box(card)).toEqual(before);
  expect(await box(menu)).toEqual(start);
});

test.describe("touch", () => {
  test.use({ hasTouch: true });

  test("a tablet can switch menu and category by tapping just once", async ({ page }) => {
    await visit(page);
    await button(page, "Tạo mã QR").tap();
    await item(page, "Mạng xã hội").tap();
    await expect(item(page, "Công cụ tạo mã QR Facebook")).toBeVisible();
    await button(page, "Mẫu").tap();
    await expect(item(page, "Tất cả thiết kế mã QR")).toBeVisible();
    await page.touchscreen.tap(30, 720);
    await expect(page.getByRole("menu")).toBeHidden();
  });

  test("the cookie settings button cannot cover the phone sign-in link", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page);
    const settings = page.getByRole("button", { name: "Tùy chọn phân tích", exact: true });
    await expect(settings).toBeVisible();
    await button(page, "Mở menu điều hướng").tap();
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    await settled(nav.locator(".."));
    const signin = nav.getByRole("link", { name: "Đăng nhập", exact: true });
    await signin.scrollIntoViewIfNeeded();
    const label = await box(signin);
    await page.touchscreen.tap(label.x + 20, label.y + label.height / 2);
    await expect(page).toHaveURL(/\/login$/);
  });

  test("the phone menu stays below the header and dismisses on outside input or Escape", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 630 });
    await visit(page);
    const toggle = button(page, "Mở menu điều hướng");
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    await toggle.tap();
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Hướng dẫn", exact: true })).toHaveAttribute("href", "/guides");
    const panel = nav.locator("..");
    await settled(panel);
    const header = await box(page.getByRole("banner"));
    const bounds = await box(panel);
    expect(bounds.y).toBeCloseTo(header.y + header.height, 0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(630);
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const last = nav.getByRole("link", { name: "Đăng nhập", exact: true });
    await last.scrollIntoViewIfNeeded();
    expect(await panel.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await page.touchscreen.tap(75, 30);
    await expect(nav).toBeHidden();
    await toggle.tap();
    await expect(nav.getByRole("link", { name: "Trang web", exact: true })).toBeInViewport();
    await last.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(nav).toBeHidden();
    await toggle.tap();
    await nav.getByRole("link", { name: "Hướng dẫn", exact: true }).tap();
    await expect(page).toHaveURL(/\/guides$/);
    await expect(nav).toBeHidden();
  });
});

test("crossing the desktop breakpoint dismisses the previous menu in both directions", async ({ page }) => {
  await visit(page);
  await button(page, "Mẫu").press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(page.getByRole("menu")).toBeHidden();
  const toggle = button(page, "Mở menu điều hướng");
  await toggle.press("Enter");
  await expect(button(page, "Đóng")).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(button(page, "Mẫu")).toBeVisible();
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("reduced motion skips menu, category and mobile travel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page);
  await page.evaluate(() => {
    const movements: string[] = [];
    Object.assign(window, { movements });
    for (const event of ["animationstart", "transitionrun"]) {
      document.addEventListener(event, e => {
        if (e.target instanceof Element && e.target.closest('header nav, header button[aria-expanded], header [id]:has(> nav), [role="menu"]')) {
          movements.push(e instanceof AnimationEvent ? e.animationName : (e as TransitionEvent).propertyName);
        }
      });
    }
  });
  await button(page, "Tạo mã QR").press("Enter");
  await item(page, "Mạng xã hội").click();
  await expect(item(page, "Công cụ tạo mã QR Facebook")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Mở menu điều hướng").press("Enter");
  await button(page, "Đóng").press("Escape");
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await page.evaluate(() => (window as unknown as { movements: string[] }).movements)).toEqual([]);
});
