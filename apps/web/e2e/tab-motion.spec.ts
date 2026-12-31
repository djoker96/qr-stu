import { expect as baseExpect, test, type Locator, type Page } from "@playwright/test";

test.describe.configure({ timeout: 90_000 });
const expect = baseExpect.configure({ timeout: 15_000 });

async function open(page: Page) {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.goto("/");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
}

const tools = (page: Page) => page.getByRole("tablist", { name: "Công cụ tạo mã" });
const tool = (page: Page, name: string) => tools(page).getByRole("tab", { name, exact: true });
const box = async (target: Locator) => (await target.boundingBox())!;

/** Sample the real CSS animations at known times, even on a low-FPS CI runner. */
async function record(page: Page, act: () => Promise<unknown>) {
  await page.evaluate(() => {
    const root = document.querySelector("[data-active-tool]")!;
    const observer = new MutationObserver(() => {
      for (const animation of root.getAnimations({ subtree: true })) {
        if (animation instanceof CSSAnimation && ["tab-slide", "tab-enter"].includes(animation.animationName))
          animation.pause();
      }
    });
    observer.observe(root, { attributes: true, childList: true, subtree: true });
    Object.assign(window, { tabObserver: observer });
  });
  const previous = await tools(page).locator('[aria-selected="true"]').getAttribute("data-tool-tab");
  await act();
  await expect(tools(page).locator('[aria-selected="true"]')).not.toHaveAttribute("data-tool-tab", previous!);
  return page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    (window as unknown as { tabObserver: MutationObserver }).tabObserver.disconnect();
    const list = document.querySelector("[data-tool-tab]")!.parentElement!;
    const panel = document.querySelector("#tao-qr > [role=tabpanel]:not([hidden])")!;
    const fields = panel.querySelector(".public-qr-fields");
    const animations = document.querySelector("[data-active-tool]")!.getAnimations({ subtree: true })
      .filter(a => a instanceof CSSAnimation && ["tab-slide", "tab-enter"].includes(a.animationName));
    const frames = Array.from({ length: 21 }, (_, index) => {
      for (const animation of animations) animation.currentTime = index * 16;
      return {
        bar: list.querySelector("[data-tab-indicator]")?.getBoundingClientRect().left ?? NaN,
        fields: fields?.getBoundingClientRect().left ?? NaN,
        opacity: fields ? Number(getComputedStyle(fields).opacity) : NaN,
        preview: panel.querySelector(".public-qr-preview")?.getBoundingClientRect().left ?? NaN,
        list: list.getBoundingClientRect().left,
      };
    });
    for (const animation of animations) animation.finish();
    return frames;
  });
}

async function settled(page: Page, name: string) {
  const [bar, tab] = [await box(tools(page).locator("[data-tab-indicator]")), await box(tool(page, name))];
  expect(bar.x).toBeCloseTo(tab.x, 0);
  expect(bar.width).toBeCloseTo(tab.width, 0);
}

/** Load the lazy tools first, so a sample measures the transition and not the download. */
async function warm(page: Page) {
  for (const [name, id] of [["Liên kết thông minh", "smartlink-tool"], ["Mã vạch", "barcode-tool"]] as const) {
    await tool(page, name).click();
    await expect(page.getByTestId(id)).toBeVisible();
  }
  await tool(page, "Mã QR").click();
  await page.waitForTimeout(500);
}

test("the indicator slides, content enters from the new tab's side and the preview stays put", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(tools(page).locator("[data-tab-indicator]")).toHaveCount(1);
  await settled(page, "Mã QR");
  await warm(page);

  const start = await box(tool(page, "Mã QR"));
  const end = await box(tool(page, "Mã vạch"));
  const right = await record(page, () => tool(page, "Mã vạch").click());
  expect(right.filter(({ bar }) => bar > start.x + 2 && bar < end.x - 2).length).toBeGreaterThan(2);
  expect(Math.max(...right.map(({ bar }) => bar))).toBeLessThanOrEqual(end.x + 1);
  await settled(page, "Mã vạch");

  const rest = right.at(-1)!;
  expect(rest.opacity).toBe(1);
  const entering = right.filter(({ opacity }) => opacity < 1);
  expect(entering.length).toBeGreaterThan(2);
  expect(entering.every(({ fields }) => fields >= rest.fields)).toBe(true);
  expect(new Set(right.map(({ list }) => list)).size).toBe(1);
  // The QR and barcode previews share one slot; neither may be dragged along by the panel.
  expect(entering.every(({ preview }) => preview === rest.preview)).toBe(true);

  const left = await record(page, () => tool(page, "Mã QR").click());
  const back = left.filter(({ opacity }) => opacity < 1);
  expect(back.length).toBeGreaterThan(2);
  expect(back.every(({ fields }) => fields <= left.at(-1)!.fields)).toBe(true);
  await settled(page, "Mã QR");
});

test("a second choice mid-slide continues from where the indicator is", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await warm(page);
  const [before, after, start, end] = await page.evaluate(async () => {
    const tabs = document.querySelectorAll<HTMLElement>("[data-tool-tab]");
    const left = (element: Element) => element.getBoundingClientRect().left;
    const bar = () => left(document.querySelector("[data-tool-tab] [data-tab-indicator]")!);
    const [start, end] = [left(tabs[0]!), left(tabs[2]!)];
    tabs[2]!.click();
    // Wait for a frame that is really in flight; a fixed delay would depend on the machine.
    do await new Promise(requestAnimationFrame); while (bar() < start + 20 || bar() === end);
    const before = bar();
    tabs[0]!.click();
    await Promise.resolve();
    return [before, bar(), start, end];
  });
  expect(before).toBeGreaterThan(start!);
  expect(before).toBeLessThan(end!);
  expect(Math.abs(after! - before!)).toBeLessThan(2);
  await page.waitForTimeout(500);
  await settled(page, "Mã QR");
});

test("arrow keys drive the same motion and keep focus on the tab", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await warm(page);
  await tool(page, "Mã QR").focus();
  const frames = await record(page, () => page.keyboard.press("ArrowRight"));
  expect(new Set(frames.map(({ bar }) => Math.round(bar))).size).toBeGreaterThan(3);
  await expect(tool(page, "Liên kết thông minh")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(tool(page, "Mã vạch")).toBeFocused();
  await expect(tool(page, "Mã vạch")).toHaveAttribute("aria-selected", "true");
  await page.waitForTimeout(500);
  await settled(page, "Mã vạch");
});

test("reduced motion swaps tabs without any travel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await warm(page);
  const ends = [Math.round((await box(tool(page, "Mã QR"))).x), Math.round((await box(tool(page, "Mã vạch"))).x)];
  const frames = await record(page, () => tool(page, "Mã vạch").click());
  expect([...new Set(frames.map(({ bar }) => Math.round(bar)))].every((bar) => ends.includes(bar))).toBe(true);
  expect(frames.every(({ opacity }) => opacity === 1)).toBe(true);
  await settled(page, "Mã vạch");
});

test("the indicator follows its tab when the layout changes", async ({ page }) => {
  await open(page);
  await tool(page, "Liên kết thông minh").click();
  await expect(page.getByTestId("smartlink-tool")).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(400);
    await settled(page, "Liên kết thông minh");
  }
});

test("the nested image tabs stay still when only the outer tools move", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await warm(page);
  const editor = page.locator("[data-art-editor]");
  // Everything the inner tab bar animates in the frames after an action elsewhere.
  const moving = (selector: string) => page.evaluate(async (selector) => {
    const names = new Set<string>();
    document.querySelector<HTMLElement>(selector)!.click();
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame);
      const inner = document.querySelector("[data-art-editor]");
      const bar = inner?.querySelector("[data-tab-indicator]");
      if (bar && Math.abs(bar.getBoundingClientRect().left - bar.parentElement!.getBoundingClientRect().left) > 1) names.add("indicator");
      if (inner?.querySelector("[role=tabpanel]:not([hidden])")?.getAnimations().length) names.add("panel");
    }
    return [...names];
  }, selector);
  // First mount, right after the outer tabs have travelled.
  expect(await moving(".public-qr-style-grid button:nth-child(2)")).toEqual([]);
  await editor.getByRole("tab", { name: "Mã QR nghệ thuật" }).click();
  await page.waitForTimeout(600);
  // Hidden and shown again: CSS restarts whatever is still armed.
  await tool(page, "Mã vạch").click();
  await page.waitForTimeout(600);
  expect(await moving('[data-tool-tab="0"]')).toEqual([]);
});

test.describe("touch", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("taps switch both tab bars while the floating preview holds its corner", async ({ page }) => {
    await open(page);
    await warm(page);
    const frames = await record(page, () => tool(page, "Mã vạch").tap());
    await settled(page, "Mã vạch");
    const previews = frames.filter(({ opacity }) => opacity < 1).map(({ preview }) => preview);
    expect(previews.length).toBeGreaterThan(2);
    expect(new Set(previews).size).toBe(1);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(390);

    await tool(page, "Mã QR").tap();
    const imageTab = page.getByRole("button", { name: /Mã QR hình ảnh/ });
    await imageTab.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await imageTab.tap();
    const editor = page.locator("[data-art-editor]");
    const art = editor.getByRole("tab", { name: "Mã QR nghệ thuật" });
    await art.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await art.tap();
    await expect(art).toHaveAttribute("aria-selected", "true");
    await expect(editor.getByRole("group", { name: "Chủ đề" })).toBeVisible();
    await expect(async () => {
      const [bar, tab] = [await box(editor.locator("[data-tab-indicator]")), await box(art)];
      expect(bar.x).toBeCloseTo(tab.x, 0);
      expect(bar.width).toBeCloseTo(tab.width, 0);
      expect(tab.height).toBeGreaterThanOrEqual(44);
    }).toPass({ timeout: 5000 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
