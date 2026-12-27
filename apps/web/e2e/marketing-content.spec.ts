import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { parse } from "node-html-parser";
import { QR_STUDIO_GUIDES } from "../lib/qr-studio-guides";
import { BUSINESS_QR_GUIDES } from "../lib/business-qr-guides";
import { CHANNEL_DOCUMENT_GUIDES } from "../lib/channel-document-guides";
import { QR_BLOG_CONTENT } from "../lib/qr-blog-content";
import { QR_PRINT_GUIDES } from "../lib/qr-print-guides";
import { getPublicRoute } from "../i18n/config";
import { ANALYTICS_CONSENT } from "../lib/ga4";

const illustratedGuides = { ...QR_STUDIO_GUIDES, ...BUSINESS_QR_GUIDES, ...CHANNEL_DOCUMENT_GUIDES, ...QR_PRINT_GUIDES, ...QR_BLOG_CONTENT };

const keywordLandingPaths = [
  "/tao-ma-qr-mien-phi",
  "/tao-ma-qr-tu-link",
  "/tao-ma-qr-co-logo",
  "/tao-ma-qr-theo-nen-tang",
] as const;

const paths = [
  "/pricing",
  "/dynamic-qr-code",
  "/pdf-qr-code",
  "/guides",
  "/blog",
  "/qr-code-menu",
  "/tao-ma-qr-hinh-anh",
  "/tao-ma-qr-wifi",
  ...keywordLandingPaths,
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
  ...Object.keys(QR_PRINT_GUIDES),
  ...Object.keys(QR_BLOG_CONTENT),
] as const;

test("marketing URLs expose SSR content and only published locale metadata", async ({ request }) => {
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
      const document = parse(html);
      const cover = `/marketing/covers${pathname}.webp`;
      const image = document.querySelector('main img[src*="covers"]')?.getAttribute("src") ?? "";
      expect(decodeURIComponent(image), route).toContain(cover);
      expect(document.querySelector('meta[property="og:image"]')?.getAttribute("content"), route).toBe(`https://qr-stu.com${cover}`);
      const title = html.match(/<title>(.*?)<\/title>/)?.[1] ?? "";
      expect(title.match(/QR STUDIO/g), route).toHaveLength(1);
    }
  }
});

test("server HTML links to the published language versions of the current page", async ({ request }) => {
  const homeAlternates = { vi: "/", en: "/en", fr: "/fr", es: "/es", de: "/de", ja: "/ja", ko: "/ko", ru: "/ru" };
  const pricingAlternates = { vi: "/pricing", en: "/en/pricing" };
  for (const [path, alternates, active] of [
    ["/", homeAlternates, "vi"],
    ["/ja", homeAlternates, "ja"],
    ["/en/pricing", pricingAlternates, "en"],
    ["/tao-ma-qr-tu-link", {}, null],
  ] as const) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    const links = parse(await response.text()).querySelectorAll("footer a[hreflang][href]");
    expect(Object.fromEntries(links.map((link) => [link.getAttribute("hreflang"), link.getAttribute("href")])), path).toEqual(alternates);
    expect(links.find((link) => link.getAttribute("aria-current") === "page")?.getAttribute("hreflang") ?? null).toBe(active);
  }
});

test("Vietnamese QR entry points open the matching form and preserve the canonical", async ({ page, request }) => {
  await page.goto("/guides/google-drive-qr-code");
  await page.getByRole("link", { name: "Tạo QR cho link Drive", exact: true }).first().click();
  const url = page.getByRole("textbox", { name: "URL", exact: true });
  await expect(url).toHaveValue("");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://qr-stu.com/tao-ma-qr-theo-nen-tang");
  await url.fill("https://example.com/thuc-don");
  await page.getByTestId("wizard-navigation").getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByTestId("content-form-url")).toHaveCount(0);

  await page.goto("/pdf-qr-code");
  await expect(page.getByTestId("content-form-pdf")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  for (const [slug, type] of [["tao-ma-qr-hinh-anh", "gallery"], ["tao-ma-qr-wifi", "wifi"]]) {
    await page.goto(`/${slug}`);
    await expect(page.locator("main h1")).toHaveCount(1);
    await expect(page.locator(`main a[href="/workspaces?createQr=${type}"]`)).toBeVisible();
    expect(await page.locator("html").evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect((await request.get(`/en/${slug}`, { maxRedirects: 0 })).status()).toBe(404);
  }
  await page.getByRole("link", { name: "Mở biểu mẫu Wi-Fi trong workspace" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/workspaces?createQr=wifi");
});

test("Vietnamese keyword landing pages link to working tools", async ({ page, request, baseURL }) => {
  await page.context().addCookies([{ name: ANALYTICS_CONSENT, value: "denied", url: baseURL! }]);
  await page.goto("/");
  for (const path of keywordLandingPaths) {
    await expect(page.locator(`main a[href="${path}"]`)).toBeVisible();
    expect((await request.get(`/en${path}`, { maxRedirects: 0 })).status()).toBe(404);
  }
  expect((await request.get("/tao-ma-qr-thanh-toan")).status()).toBe(404);

  await page.setViewportSize({ width: 320, height: 812 });
  for (const path of keywordLandingPaths) {
    await page.goto(path);
    expect(await page.locator("html").evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByRole("link", { name: "Tìm loại link theo nền tảng" }).click();
  await expect(page).toHaveURL(/#chon-link$/);
  await expect(page.getByRole("row").filter({ hasText: "Google Forms" })).toContainText("Link trả lời");

  await page.goto("/tao-ma-qr-tu-link");
  await page.getByRole("link", { name: "Dán link để tạo QR" }).click();
  const input = page.getByRole("textbox", { name: "URL", exact: true });
  await expect(input).toHaveValue("");
  const next = page.getByTestId("wizard-navigation").getByRole("button", { name: "Tiếp tục" });
  await next.click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("https://example.com/lich-hen");
  await next.click();
  await expect(page.getByRole("switch", { name: "Nền trong suốt" })).toBeVisible();

  await page.goto("/tao-ma-qr-mien-phi");
  await page.getByRole("link", { name: "Mở công cụ tạo QR", exact: true }).click();
  await expect(page).toHaveURL(/\/#tao-qr$/);
  await expect(page.getByRole("region", { name: "Tạo mã QR mới" })).toBeVisible();

  await page.goto("/tao-ma-qr-co-logo");
  await page.getByRole("link", { name: "Tạo QR có logo trong workspace" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/workspaces?createQr=url");
});

test("drafts stay unpublished and unsupported locale falls back to English", async ({ request }) => {
  for (const slug of ["bank-transfer-qr-code", "qr-code-without-sign-up", "attendance-qr-code", "event-check-in-qr-code"])
    for (const prefix of ["", "/en"]) expect((await request.get(`${prefix}/blog/${slug}`)).status(), slug).toBe(404);
  for (const slug of ["google-review-qr-code"])
    expect((await request.get(`/en/guides/${slug}`, { maxRedirects: 0 })).status(), slug).toBe(404);

  const fallback = await request.get("/fr/pricing?from=t17", { maxRedirects: 0 });
  expect(fallback.status()).toBe(308);
  const location = fallback.headers().location;
  expect(location).toBeTruthy();
  expect(new URL(location!, process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000").pathname).toBe("/en/pricing");
});

test("guides hubs publish 30 VI and 29 EN articles with working internal links", async ({ page, request }) => {
  test.setTimeout(120_000);
  for (const prefix of ["", "/en"]) {
    await page.goto(`${prefix}/guides`);
    const articleLinks = page.locator(`main a[href^="${prefix}/guides/"]`);
    await expect(articleLinks).toHaveCount(prefix ? 29 : 30);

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
      expect(article.image).toBe(`https://qr-stu.com/marketing/covers${pathname}.webp`);
      await expect(page.locator("main figure img")).toHaveAttribute("alt", content.imageAlt!);
      const breadcrumb = JSON.parse(graph!)["@graph"].find((entry: { "@type": string }) => entry["@type"] === "BreadcrumbList");
      expect(breadcrumb.itemListElement[1].item).toBe(`https://qr-stu.com${prefix}${pathname.startsWith("/blog/") ? "/blog" : "/guides"}`);
      expect((await request.get(content.image!)).status()).toBe(200);
      const internalLinks = await page.locator('main a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
      if (locale === "en") expect(internalLinks.every((href) => href.startsWith("/en")), pathname).toBe(true);
    }
  }
});

test("blog hubs curate 29 articles and body links render localized crawlable anchors", async ({ page, request }) => {
  for (const prefix of ["", "/en"]) {
    await page.goto(`${prefix}/blog`);
    await expect(page.locator("main h2")).toHaveCount(5);
    const articles = page.locator(`main a[href^="${prefix}/blog/"], main a[href^="${prefix}/guides/"]`);
    await expect(articles).toHaveCount(29);
    expect(new Set(await articles.evaluateAll((links) => links.map((link) => link.getAttribute("href")))).size).toBe(29);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator("html").evaluate((element) => element.scrollWidth <= window.innerWidth)).toBe(true);
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.goto(`${prefix}/blog/how-to-create-a-qr-code`);
    for (const id of ["on-mobile", "on-desktop"]) {
      await expect(page.locator(`section#${id}`)).toHaveCount(1);
      await page.locator(`a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
    }
    const response = await request.get(`${prefix}/guides/qr-studio-getting-started`);
    expect(await response.text()).toContain(`href="${prefix}/blog/how-to-create-a-qr-code"`);
    await page.goto(`${prefix}/blog/qr-code-size-guide`);
    await expect(page.locator(`section p a[href="${prefix}/guides/print-qr-code"]`)).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.locator("header").getByRole("button", { name: prefix ? "Choose language" : "Chọn ngôn ngữ", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: /English/ })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Tiếng Việt/ })).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("Vietnamese-only articles offer only their published language", async ({ page }) => {
  for (const slug of ["google-review-qr-code"]) {
    await page.goto(`/guides/${slug}`);
    await page.locator("header").getByRole("button", { name: "Chọn ngôn ngữ", exact: true }).click();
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
  await expect(monthly).not.toContainText(/Enterprise/i);
  if (process.env.PRO_TRIAL_ENABLED === "true") {
    await expect(monthly.getByRole("link", { name: "Dùng thử Pro 14 ngày" })).toHaveAttribute("href", /\/dashboard$/);
  } else {
    await expect(monthly).not.toContainText(/Dùng thử Pro|trial/i);
  }
  await page.locator("#marketing-pricing-yearly").focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#marketing-pricing-yearly-panel")).toBeVisible();
  await expect(page.locator("#marketing-pricing-yearly-panel")).toContainText("99.000đ");

  await page.goto("/en/pricing");
  await expect(page.locator("#marketing-pricing-monthly-panel")).toContainText("$6");
  await expect(page.locator("#marketing-pricing-monthly-panel")).toContainText("$9");
  if (process.env.PRO_TRIAL_ENABLED === "true") {
    await expect(page.locator("#marketing-pricing-monthly-panel")).toContainText("Try Pro for 14 days");
  }
});

test("structured data parses and matches the visible page types", async ({ page }) => {
  for (const [route, types] of [
    ["/dynamic-qr-code", ["FAQPage"]],
    ["/guides/change-qr-code-destination", ["Article", "BreadcrumbList"]],
    ["/guides", ["CollectionPage"]],
    ["/blog", ["CollectionPage"]],
    ["/blog/what-is-a-qr-code", ["Article", "BreadcrumbList"]],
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

test("articles fit mobile and their image and table layouts remain accessible", async ({ page }) => {
  test.setTimeout(240_000);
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

test("public menus support keyboard navigation on desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  // The menus arrive as plain HTML and ignore keys until the scripts run; the cookie notice only shows up after that.
  const notice = page.getByRole("button", { name: "Decline", exact: true });
  await expect(notice).toBeVisible();
  const header = page.locator("header").first();
  const products = header.getByRole("button", { name: "Features", exact: true });
  await products.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "QR PDF" })).toHaveAttribute("href", "/en/pdf-qr-code");
  await page.keyboard.press("Escape");
  await expect(products).toBeFocused();
  await expect(page.getByRole("menuitem", { name: "QR PDF" })).toBeHidden();

  const creator = header.getByRole("button", { name: "Create a QR code", exact: true });
  await creator.hover();
  await expect(page.getByRole("menuitem", { name: "Links and content", exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "PDF QR code generator", exact: true })).toHaveAttribute("href", "/en?type=pdf#tao-qr");
  await page.getByRole("menuitem", { name: "Social media", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "YouTube QR code generator", exact: true })).toHaveAttribute("href", "/en/guides/youtube-video-qr-code");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/en/privacy");
  await expect(notice).toBeVisible();
  const mobileMenu = header.getByRole("button", { name: /open.*menu/i });
  await mobileMenu.press("Enter");
  const guides = header.getByRole("link", { name: "Guides", exact: true });
  await expect(guides).toHaveAttribute("href", "/en/guides");
  await expect(header.getByRole("button", { name: "Choose language" })).toBeVisible();
  const close = header.getByRole("button", { name: "Close", exact: true });
  await expect(close).toHaveAttribute("aria-expanded", "true");
  await guides.press("Escape");
  await expect(mobileMenu).toBeFocused();
  await expect(mobileMenu).toHaveAttribute("aria-expanded", "false");
  await expect(guides).toBeHidden();
  await expect(page.locator("footer").getByRole("link", { name: "Terms of service" })).toHaveAttribute("href", "/en/terms");
});
