import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PLANS } from "@qr/billing-core/plans";
import { PUBLIC_ROUTES, localizedPath, stripLocalePrefix } from "../i18n/config.ts";
import { MARKETING_CONTENT } from "../lib/marketing-content.ts";

const HOME_SEO_TITLE = "Công cụ tạo mã QR Code online | QR STUDIO";
const HOME_SEO_DESCRIPTION = "Tạo và quản lý mã QR cho website, tài liệu, hình ảnh, menu và Wi-Fi. Xem trước thiết kế và theo dõi lượt quét với QR STUDIO.";

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.context().addCookies([
    {
      name: "NEXT_LOCALE",
      value: "vi",
      url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
    },
  ]);
});

test("homepage SSR exposes all supported locale metadata", async ({ request }) => {
  const locales = [
    ["vi", "vi_VN", "/", "Chọn ngôn ngữ"],
    ["en", "en_US", "/en", "Choose language"],
    ["fr", "fr_FR", "/fr", "Choisir la langue"],
    ["es", "es_ES", "/es", "Elegir idioma"],
    ["de", "de_DE", "/de", "Sprache auswählen"],
    ["ja", "ja_JP", "/ja", "言語を選択"],
    ["ko", "ko_KR", "/ko", "언어 선택"],
    ["ru", "ru_RU", "/ru", "Выбрать язык"],
  ] as const;
  for (const [locale, ogLocale, route, languageLabel] of locales) {
    const response = await request.get(route, { headers: { "accept-language": locale } });
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html).toContain(`<html lang="${locale}"`);
    expect(html).toContain(`property="og:locale" content="${ogLocale}"`);
    expect(html).toContain(`hrefLang="${locale}"`);
    expect(html).toContain('hrefLang="x-default"');
    const canonical = route === "/" ? "https://qr-stu.com" : new URL(route, "https://qr-stu.com").toString();
    expect(html).toContain(`rel="canonical" href="${canonical}"`);
    expect(html).toContain(languageLabel);
    if (locale === "en") {
      expect(html).toContain(`<title>QR STUDIO | Create, manage and track QR codes</title>`);
      expect(html).toContain('name="description" content="Create QR codes online with QR STUDIO for websites, Google Drive, Forms and PDFs. Start with Free within its limits, save codes and track scans."');
      expect(html).toContain(`property="og:title" content="QR STUDIO | Create, manage and track QR codes"`);
      expect(html).toContain(`name="twitter:title" content="QR STUDIO | Create, manage and track QR codes"`);
    }
  }
});

test("marketing URL stays authoritative over cookie and browser language", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "accept-language": "fr-FR,fr;q=0.9" });
  await page.context().addCookies([{
    name: "NEXT_LOCALE",
    value: "en",
    url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
  }]);

  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  expect((await page.context().cookies()).find((cookie) => cookie.name === "NEXT_LOCALE")?.value).toBe("en");

  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("unknown and unpublished localized routes return 404", async ({ request }) => {
  for (const path of ["/not-published-t04", "/en/not-published-t04"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test("legal pages publish only Vietnamese and English metadata", async ({ request }) => {
  for (const pathname of ["/privacy", "/terms"]) {
    for (const [route, lang] of [[pathname, "vi"], [`/en${pathname}`, "en"]] as const) {
      const response = await request.get(route);
      expect(response.status(), route).toBe(200);
      const html = await response.text();
      expect(html).toContain(`<html lang="${lang}"`);
      expect(html).toContain('hrefLang="vi"');
      expect(html).toContain('hrefLang="en"');
      expect(html).toContain('hrefLang="x-default"');
      for (const locale of ["fr", "es", "de", "ja", "ko", "ru"]) {
        expect(html).not.toContain(`hrefLang="${locale}"`);
      }
      expect(html).toContain(`rel="canonical" href="${new URL(route, "https://qr-stu.com").toString()}"`);
    }
  }
});

test("legal fallbacks, links and switcher follow the two published locales", async ({ page, request }) => {
  for (const pathname of ["/privacy", "/terms"]) {
    for (const locale of ["fr", "es", "de", "ja", "ko", "ru"]) {
      const response = await request.get(`/${locale}${pathname}?from=t05`, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      const location = response.headers().location;
      expect(location).toBeTruthy();
      if (!location) throw new Error("Missing legal redirect location");
      const redirect = new URL(location, process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000");
      expect(redirect.pathname).toBe(`/en${pathname}`);
      expect(redirect.search).toBe("?from=t05");
    }
  }

  await page.goto("/fr");
  await expect(page.locator('a[href="/en/privacy"]').first()).toBeVisible();
  await expect(page.locator('a[href="/en/terms"]').first()).toBeVisible();

  await page.goto("/fr/register");
  const registrationTerms = page.locator("p").filter({ has: page.locator('a[href="/en/terms"]') });
  await expect(registrationTerms.locator('a[href="/en/privacy"]')).toBeVisible();
  await expect(registrationTerms.locator('a[href="/en/terms"]')).toBeVisible();

  await page.goto("/en/privacy");
  const trigger = page.getByRole("button", { name: "Choose language" }).first();
  await trigger.click();
  await expect(page.getByText("Tiếng Việt (VI)", { exact: true })).toBeVisible();
  await expect(page.getByText("English (EN)", { exact: true })).toBeVisible();
  await expect(page.getByText("Français (FR)", { exact: true })).toHaveCount(0);
});

test("About publishes factual Vietnamese and English content with policy links", async ({ page, request }) => {
  for (const [route, lang, title, privacy, terms, creator] of [
    ["/about", "vi", "Giới thiệu QR STUDIO", "/privacy", "/terms", "/#tao-qr"],
    ["/en/about", "en", "About QR STUDIO", "/en/privacy", "/en/terms", "/en#tao-qr"],
  ] as const) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<html lang="${lang}"`);
    expect(html).toContain(`rel="canonical" href="${new URL(route, "https://qr-stu.com").toString()}"`);
    expect(html).toContain('hrefLang="vi"');
    expect(html).toContain('hrefLang="en"');
    expect(html).toContain('hrefLang="x-default"');
    expect(html).not.toMatch(/hrefLang="(?:fr|es|de|ja|ko|ru)"/);

    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    const main = page.locator("main");
    await expect(main).toContainText("contact@qr-stu.com");
    await expect(main).toContainText(lang === "vi" ? "QR tĩnh cho Wi‑Fi" : "static Wi‑Fi QR");
    await expect(main).toContainText(lang === "vi" ? "QR động cho website" : "dynamic codes for websites");
    await expect(main).toContainText("QR-Stu");
    await expect(main.locator(`a[href="${privacy}"]`)).toBeVisible();
    await expect(main.locator(`a[href="${terms}"]`)).toBeVisible();
    await expect(main.locator(`a[href="${creator}"]`)).toBeVisible();
    await expect(page.locator(`a[href="${route}"]:not([hreflang])`)).toHaveCount(2);
    await expect(page.locator(`footer a[href="${route}"][hreflang="${lang}"]`)).toHaveAttribute("aria-current", "page");
  }

  const fallback = await request.get("/fr/about?from=t08", { maxRedirects: 0 });
  expect(fallback.status()).toBe(308);
  const location = fallback.headers().location;
  expect(location).toBeTruthy();
  if (!location) throw new Error("Missing About fallback location");
  const redirect = new URL(location, process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000");
  expect(redirect.pathname).toBe("/en/about");
  expect(redirect.search).toBe("?from=t08");

  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("language switcher shows flags and filters names without accents", async ({ page }) => {
  await page.goto("/");

  const trigger = page.getByRole("button", { name: "Chọn ngôn ngữ" }).first();
  await expect(trigger.locator("img")).toHaveAttribute("src", /\/flag\/VN\.svg/);
  await trigger.click();

  const search = page.getByRole("textbox", { name: "Tìm ngôn ngữ…" });
  await expect(search).toBeFocused();
  await expect(page.getByText("Tiếng Việt (VI)", { exact: true })).toBeVisible();
  await expect(page.getByText("English (EN)", { exact: true })).toBeVisible();

  await search.fill("viet");
  await expect(page.getByText("Tiếng Việt (VI)", { exact: true })).toBeVisible();
  await expect(page.getByText("English (EN)", { exact: true })).toBeHidden();

  await search.fill("unknown");
  await expect(page.getByText("Không tìm thấy ngôn ngữ", { exact: true })).toBeVisible();

  await search.fill("en");
  await page.getByText("English (EN)", { exact: true }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("button", { name: "Choose language" }).first().locator("img"))
    .toHaveAttribute("src", /\/flag\/US\.svg/);
});

test("homepage SSR renders the full public wizard without duplicate landmarks", async ({
  page,
  request,
}) => {
  const response = await request.get("/", { headers: { "accept-language": "vi" } });
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  expect((html.match(/aria-pressed=/g) ?? []).length).toBe(11);
  expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
  expect((html.match(/<main\b/g) ?? []).length).toBe(1);
  const escapedTitle = HOME_SEO_TITLE.replaceAll("&", "&amp;");
  expect(html).toContain(`<title>${escapedTitle}</title>`);
  expect(html).toContain(`name="description" content="${HOME_SEO_DESCRIPTION}"`);
  expect(html).toContain(`property="og:title" content="${escapedTitle}"`);
  expect(html).toContain(`property="og:description" content="${HOME_SEO_DESCRIPTION}"`);
  expect(html).toContain('property="og:type" content="website"');
  expect(html).toContain('property="og:locale" content="vi_VN"');
  expect(html).toContain('name="twitter:card" content="summary_large_image"');
  expect(html).toContain(`name="twitter:title" content="${escapedTitle}"`);
  expect(html).toContain(`name="twitter:description" content="${HOME_SEO_DESCRIPTION}"`);
  expect(html).toContain('rel="canonical"');
  expect(html).toContain('id="home-structured-data"');
  expect(html).toContain('"@type":"FAQPage"');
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
  await expect(page).toHaveTitle(HOME_SEO_TITLE);
  await expect(page.locator("h1")).toContainText("Tạo mã QR trực tuyến");
  await expect(page.locator("main > section").first()).toContainText("Tạo mã QR cho URL, PDF và danh sách liên kết miễn phí;");
  await expect(page.locator("#tao-qr")).toBeVisible();
  await expect(page.locator('#tao-qr button[aria-disabled="true"]')).toHaveCount(8);
  await expect(page.locator("#tinh-nang")).toHaveCount(1);
  await expect(page.locator("#bang-gia")).toHaveCount(1);
  await expect(page.locator("#cau-hoi")).toHaveCount(1);
  await expect(page.getByRole("radio", { name: "Theo tháng" })).toBeChecked();
  await expect(page.locator("#pricing-monthly-panel")).toBeVisible();
  await expect(page.locator("#pricing-yearly-panel")).toBeHidden();
  await expect(page.locator("#pricing-monthly-panel")).toContainText("149.000đ");
  await expect(page.locator("#pricing-monthly-panel")).toContainText("229.000đ");
  await expect(page.locator("#pricing-monthly-panel")).not.toContainText("USD");
  await expect(page.locator("#pricing-monthly-panel")).toContainText("Premium");
  await expect(page.locator('label[for="pricing-yearly"]')).toContainText("(-34%)");
  await page.locator('label[for="pricing-yearly"]').click();
  await expect(page.locator("#pricing-yearly-panel")).toBeVisible();
  await expect(page.locator("#pricing-monthly-panel")).toBeHidden();
  await expect(page.locator("#pricing-yearly-panel")).toContainText("99.000đ");
  await expect(page.locator("#pricing-yearly-panel")).toContainText("159.000đ");
  await expect(page.locator("#pricing-yearly-panel")).not.toContainText("USD");
  await expect(page.locator("#pricing-yearly-panel")).not.toContainText("1.188.000đ");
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

  await page.getByRole("radio", { name: "Theo tháng" }).focus();
  await expect(page.locator('label[for="pricing-monthly"]')).not.toHaveCSS("box-shadow", "none");
});

test("pricing table uses USD outside Vietnamese", async ({ page }) => {
  await page.goto("/en");

  const monthly = page.locator("#pricing-monthly-panel");
  await expect(monthly).toContainText("$6.00");
  await expect(monthly).toContainText("$9.00");
  await expect(monthly).not.toContainText("149.000");
  await expect(monthly).not.toContainText("229.000");

  await page.locator('label[for="pricing-yearly"]').click();
  const yearly = page.locator("#pricing-yearly-panel");
  await expect(yearly).toContainText("$4.00");
  await expect(yearly).toContainText("$6.00");
  await expect(yearly).not.toContainText("99.000");
  await expect(yearly).not.toContainText("159.000");
});

test("homepage publishes factual product schema and a working social image", async ({ page, request }) => {
  for (const [route, currency, prices, dynamicCopy, comparisonCopy, cta] of [
    ["/", "VND", [PLANS.free.priceMonthly, PLANS.pro.priceMonthly, PLANS.premium.priceMonthly], "10 loại còn lại là QR động", "10 loại nội dung còn lại", "Chọn Pro"],
    ["/en", "USD", [PLANS.free.priceUsdMonthly / 100, PLANS.pro.priceUsdMonthly / 100, PLANS.premium.priceUsdMonthly / 100], "the other 10 types are dynamic", "The other 10 content types", "Choose Pro"],
  ] as const) {
    await page.goto(route);
    const raw = await page.locator("#home-structured-data").textContent();
    expect(raw).toBeTruthy();
    const structuredData = JSON.parse(raw ?? "{}") as { "@graph"?: Array<Record<string, unknown>> };
    const graph = structuredData["@graph"] ?? [];
    expect(graph.map((item) => item["@type"])).toEqual([
      "Organization",
      "WebSite",
      "SoftwareApplication",
      "FAQPage",
    ]);

    const application = graph.find((item) => item["@type"] === "SoftwareApplication");
    const offers = application?.offers as Array<Record<string, unknown>>;
    expect(offers.map((offer) => offer.name)).toEqual(["Free", "Pro", "Premium"]);
    expect(offers.map((offer) => offer.price)).toEqual([...prices]);
    expect(offers.every((offer) => offer.priceCurrency === currency)).toBe(true);
    expect(raw).not.toContain("Enterprise");
    expect(raw).not.toContain("custom domain");

    const html = await page.content();
    expect(html).toContain(dynamicCopy);
    expect(html).toContain(comparisonCopy);
    await expect(page.locator("#bang-gia")).toContainText(cta);
    await expect(page.locator("#bang-gia")).not.toContainText("Enterprise");
    expect(await page.locator('meta[property="og:image"]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("content")),
    )).toEqual(["https://qr-stu.com/opengraph-image"]);
    expect(await page.locator('meta[name="twitter:image"]').getAttribute("content"))
      .toBe("https://qr-stu.com/opengraph-image");
  }

  const image = await request.get("/opengraph-image");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
  expect((await image.body()).byteLength).toBeGreaterThan(10_000);
});

test("homepage publishes a crawlable robots.txt", async ({ request }) => {
  const response = await request.get("/robots.txt");

  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).toContain("User-Agent: *");
  expect(body).toContain("Allow: /");
  expect(body).toContain("Sitemap: https://qr-stu.com/sitemap.xml");
});

test("sitemap publishes every live locale with reciprocal alternates", async ({ page, request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/xml");
  const xml = await response.text();

  const rows = await page.evaluate((source) => {
    const document = new DOMParser().parseFromString(source, "application/xml");
    if (document.querySelector("parsererror")) throw new Error("Invalid sitemap XML");
    return Array.from(document.querySelectorAll("url")).map((node) => ({
      loc: node.querySelector("loc")?.textContent ?? "",
      lastModified: node.querySelector("lastmod")?.textContent ?? null,
      alternates: Object.fromEntries(Array.from(node.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "link")).map((link) => [
        link.getAttribute("hreflang") ?? "",
        link.getAttribute("href") ?? "",
      ])),
    }));
  }, xml);

  const expectedPaths = PUBLIC_ROUTES
    .filter((route) => route.surface === "marketing" && route.published)
    .flatMap((route) => route.locales.map((locale) => localizedPath(locale, route.pathname)));
  expect(rows.map((row) => new URL(row.loc).pathname).sort()).toEqual(expectedPaths.sort());
  expect(rows).toHaveLength(115);
  const locations = new Set(rows.map((row) => row.loc));
  for (const row of rows) {
    const pathname = new URL(row.loc).pathname;
    const prefixed = stripLocalePrefix(pathname);
    const content = MARKETING_CONTENT[prefixed?.pathname ?? pathname]?.[prefixed?.locale === "en" ? "en" : "vi"];
    expect(row.lastModified, row.loc).toBe(content?.kind === "guide" ? content.updatedAt : null);
    expect(new URL(row.loc).origin).toBe("https://qr-stu.com");
    expect(row.alternates["x-default"]).toMatch(/^https:\/\/qr-stu\.com(?:\/|$)/);
    for (const alternate of Object.values(row.alternates)) {
      expect(locations.has(alternate), `${row.loc} -> ${alternate}`).toBe(true);
      expect(rows.find((candidate) => candidate.loc === alternate)?.alternates).toEqual(row.alternates);
    }
    expect((await request.get(new URL(row.loc).pathname)).status(), row.loc).toBe(200);
  }
  expect((await request.get("/not-published-t06")).status()).toBe(404);
});

test("homepage passes the automated accessibility scan", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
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
  await expect(form.getByLabel("URL liên kết 1")).toHaveValue("https://qr-stu.com");
  await page.getByRole("tab", { name: "Sau khi quét" }).click();
  const preview = page.frameLocator('[data-testid="scan-preview-frame"]');
  await expect(preview.locator(".links-hero")).toHaveCSS(
    "background-color",
    "rgb(21, 198, 84)",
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
  await expect(form.getByLabel("URL liên kết 2")).toHaveValue("https://qr-stu.com");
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
  await page.getByTestId("content-form-pdf").locator("input").first().fill("Tài liệu demo");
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
  await expect(page.getByTestId("utm-builder")).toHaveCount(0);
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
