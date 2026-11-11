import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { QR_STUDIO_GUIDES } from "../lib/qr-studio-guides";
import { BUSINESS_QR_GUIDES } from "../lib/business-qr-guides";
import { CHANNEL_DOCUMENT_GUIDES } from "../lib/channel-document-guides";
import { getPublicRoute } from "../i18n/config";

const illustratedGuides = { ...QR_STUDIO_GUIDES, ...BUSINESS_QR_GUIDES, ...CHANNEL_DOCUMENT_GUIDES };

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
  ...Object.keys(QR_STUDIO_GUIDES),
  ...Object.keys(BUSINESS_QR_GUIDES),
  ...Object.keys(CHANNEL_DOCUMENT_GUIDES),
] as const;

test("63 marketing URLs expose SSR content and only published locale metadata", async ({ request }) => {
  test.setTimeout(120_000);
  for (const pathname of paths) {
    for (const [route, lang] of [[pathname, "vi"], [`/en${pathname}`, "en"]] as const) {
      const locales = getPublicRoute(pathname)!.locales;
      if (!locales.includes(lang)) continue;
      const response = await request.get(route);
      expect(response.status(), route).toBe(200);
      const html = await response.text();
      expect(html).toContain(`<html lang="${lang}"`);
      expect(html.match(/<h1(?:\s|>)/g), route).toHaveLength(1);
      expect(html).toContain(`rel="canonical" href="${new URL(route, "https://qr-stu.com").toString()}"`);
      expect(html).toContain('hrefLang="vi"');
      expect(html.includes('hrefLang="en"'), route).toBe(locales.includes("en"));
      expect(html).toContain('hrefLang="x-default"');
      const title = html.match(/<title>(.*?)<\/title>/)?.[1] ?? "";
      expect(title.match(/QR STUDIO/g), route).toHaveLength(1);
    }
  }
});

test("blocked guides stay unpublished and unsupported locale falls back to English", async ({ request }) => {
  for (const path of ["/guides/print-qr-code", "/en/guides/print-qr-code", "/guides/qr-code-not-scanning", "/en/guides/qr-code-not-scanning"])
    expect((await request.get(path)).status(), path).toBe(404);
  for (const slug of ["google-review-qr-code", "zalo-oa-qr-code", "google-maps-location-qr-code", "facebook-page-qr-code", "office-document-qr-code"])
    expect((await request.get(`/en/guides/${slug}`, { maxRedirects: 0 })).status(), slug).toBe(404);

  const fallback = await request.get("/fr/pricing?from=t17", { maxRedirects: 0 });
  expect(fallback.status()).toBe(308);
  const location = fallback.headers().location;
  expect(location).toBeTruthy();
  expect(new URL(location!, process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000").pathname).toBe("/en/pricing");
});

test("guides hubs publish 28 VI and 23 EN articles with working internal links", async ({ page, request }) => {
  test.setTimeout(120_000);
  for (const prefix of ["", "/en"]) {
    await page.goto(`${prefix}/guides`);
    const articleLinks = page.locator(`main a[href^="${prefix}/guides/"]`);
    await expect(articleLinks).toHaveCount(prefix ? 23 : 28);

    const hrefs = await page.locator('header a[href^="/"], footer a[href^="/"], main a[href^="/"]').evaluateAll((links) =>
      [...new Set(links.map((link) => (link as HTMLAnchorElement).getAttribute("href")).filter(Boolean))] as string[],
    );
    for (const href of hrefs) expect((await request.get(href)).status(), href).toBeLessThan(400);
  }
});

test("illustrated guides expose matching schema, working images and localized links", async ({ page, request }) => {
  test.setTimeout(180_000);
  for (const [pathname, localized] of Object.entries(illustratedGuides)) {
    for (const locale of ["vi", "en"] as const) {
      const content = localized[locale];
      if (!content) continue;
      const prefix = locale === "en" ? "/en" : "";
      await page.goto(`${prefix}${pathname}`);
      await expect(page.locator("main h1")).toHaveText(content.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", content.description);
      const graph = await page.locator('#marketing-structured-data').textContent();
      const article = JSON.parse(graph!)["@graph"].find((entry: { "@type": string }) => entry["@type"] === "Article");
      expect(article).toMatchObject({ headline: content.title, inLanguage: locale, datePublished: content.publishedAt, author: { name: "QR STUDIO" }, publisher: { name: "QR STUDIO" } });
      expect((await request.get(content.image!)).status()).toBe(200);
      const internalLinks = await page.locator('main a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
      if (locale === "en") expect(internalLinks.every((href) => href.startsWith("/en")), pathname).toBe(true);
    }
  }
});

test("Vietnamese-only articles offer only their published language", async ({ page }) => {
  for (const slug of ["zalo-oa-qr-code", "facebook-page-qr-code", "office-document-qr-code"]) {
    await page.goto(`/guides/${slug}`);
    await page.getByRole("button", { name: "Chọn ngôn ngữ", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: /Tiếng Việt/ })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /English/ })).toHaveCount(0);
  }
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

test("homepage declares the primary brand and its domain-linked short name", async ({ page }) => {
  for (const route of ["/", "/en"]) {
    await page.goto(route);
    const schema = JSON.parse((await page.locator("#home-structured-data").textContent())!);
    expect(schema["@graph"].find((entry: { "@type": string }) => entry["@type"] === "WebSite")).toMatchObject({ name: "QR STUDIO", alternateName: "QR-Stu", url: "https://qr-stu.com" });
    expect((await page.title()).match(/QR STUDIO/g)).toHaveLength(1);
  }
});

test("new guides fit mobile and their image and table layouts remain accessible", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 900 });
  for (const pathname of Object.keys(illustratedGuides)) {
    for (const locale of getPublicRoute(pathname)!.locales) {
      const prefix = locale === "en" ? "/en" : "";
      await page.goto(`${prefix}${pathname}`);
      expect(await page.locator("html").evaluate((element) => element.scrollWidth <= window.innerWidth), `${prefix}${pathname}`).toBe(true);
    }
  }
  await page.goto("/en/guides/qr-code-png-vs-svg");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const table = page.getByRole("region", { name: "What is the difference between PNG and SVG?" });
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => table.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/guides/qr-code-with-logo");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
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
