import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const paths = [
  "/pricing",
  "/dynamic-qr-code",
  "/pdf-qr-code",
  "/guides",
  "/qr-code-menu",
  "/qr-code-analytics",
  "/guides/static-vs-dynamic-qr-code",
  "/guides/change-qr-code-destination",
  "/guides/update-pdf-qr-code",
  "/guides/qr-code-expiration",
  "/guides/qr-code-scan-tracking",
  "/guides/bulk-qr-code-csv",
] as const;

test("24 marketing URLs expose SSR content and reciprocal locale metadata", async ({ request }) => {
  for (const pathname of paths) {
    for (const [route, lang] of [[pathname, "vi"], [`/en${pathname}`, "en"]] as const) {
      const response = await request.get(route);
      expect(response.status(), route).toBe(200);
      const html = await response.text();
      expect(html).toContain(`<html lang="${lang}"`);
      expect(html.match(/<h1(?:\s|>)/g), route).toHaveLength(1);
      expect(html).toContain(`rel="canonical" href="${new URL(route, "https://qr-stu.com").toString()}"`);
      expect(html).toContain('hrefLang="vi"');
      expect(html).toContain('hrefLang="en"');
      expect(html).toContain('hrefLang="x-default"');
    }
  }
});

test("blocked guides stay unpublished and unsupported locale falls back to English", async ({ request }) => {
  for (const path of ["/guides/print-qr-code", "/en/guides/print-qr-code", "/guides/qr-code-not-scanning", "/en/guides/qr-code-not-scanning"])
    expect((await request.get(path)).status(), path).toBe(404);

  const fallback = await request.get("/fr/pricing?from=t17", { maxRedirects: 0 });
  expect(fallback.status()).toBe(308);
  const location = fallback.headers().location;
  expect(location).toBeTruthy();
  expect(new URL(location!, process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000").pathname).toBe("/en/pricing");
});

test("guides hub publishes exactly six articles and internal marketing links resolve", async ({ page, request }) => {
  await page.goto("/guides");
  const articleLinks = page.locator('main a[href^="/guides/"]');
  await expect(articleLinks).toHaveCount(6);

  const hrefs = await page.locator('header a[href^="/"], footer a[href^="/"], main a[href^="/"]').evaluateAll((links) =>
    [...new Set(links.map((link) => (link as HTMLAnchorElement).getAttribute("href")).filter(Boolean))] as string[],
  );
  for (const href of hrefs) expect((await request.get(href)).status(), href).toBeLessThan(400);
});

test("pricing reads the published plans and supports keyboard billing selection", async ({ page }) => {
  await page.goto("/pricing");
  const monthly = page.locator("#marketing-pricing-monthly-panel");
  await expect(monthly).toContainText("Free");
  await expect(monthly).toContainText("149.000đ");
  await expect(monthly).toContainText("229.000đ");
  await expect(monthly).not.toContainText(/Enterprise|trial/i);
  await page.locator("#marketing-pricing-yearly").focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#marketing-pricing-yearly-panel")).toBeVisible();
  await expect(page.locator("#marketing-pricing-yearly-panel")).toContainText("99.000đ");

  await page.goto("/en/pricing");
  await expect(page.locator("#marketing-pricing-monthly-panel")).toContainText("$6");
  await expect(page.locator("#marketing-pricing-monthly-panel")).toContainText("$9");
});

test("structured data parses and matches the visible page types", async ({ page }) => {
  for (const [route, types] of [
    ["/dynamic-qr-code", ["FAQPage"]],
    ["/guides/change-qr-code-destination", ["Article", "BreadcrumbList"]],
    ["/guides", ["CollectionPage"]],
  ] as const) {
    await page.goto(route);
    const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
    const parsed = schemas.flatMap((schema) => (JSON.parse(schema) as { "@graph": { "@type": string }[] })["@graph"]);
    expect(parsed.map((schema) => schema["@type"]), route).toEqual(expect.arrayContaining([...types]));
  }
});

test("marketing layout is accessible, theme-safe and fits supported viewports", async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dynamic-qr-code");
    expect(await page.locator("html").evaluate((element) => element.scrollWidth <= window.innerWidth)).toBe(true);
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/guides/change-qr-code-destination");
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
