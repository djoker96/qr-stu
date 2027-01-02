import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PLANS } from "@qr/billing-core/plans";
import { PUBLIC_ROUTES, localizedPath, stripLocalePrefix } from "../i18n/config.ts";
import { MARKETING_CONTENT } from "../lib/marketing-content.ts";

const HOME_SEO_TITLE = "Tạo mã QR Code miễn phí online | QR STUDIO";
const HOME_SEO_DESCRIPTION = "Tạo mã QR từ link, file PDF hoặc danh sách liên kết. Xem trước miễn phí, đăng nhập để lưu mã và tải PNG hoặc JPEG theo hạn mức gói Free.";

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
    await expect(page.locator(`footer a[href="${route}"]:not([hreflang])`)).toBeVisible();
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

  const header = page.locator("header");
  await expect(header.getByRole("link", { name: "API", exact: true })).toHaveCount(0);
  await expect(header.getByRole("link", { name: "Affiliate", exact: true })).toHaveCount(0);
  await expect(header.locator('img[src*="github-mark"]')).toHaveCount(0);
  const trigger = header.getByRole("button", { name: "Chọn ngôn ngữ", exact: true });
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
  expect(html).toContain("data-public-editor");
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
    "Cách Tạo Mã QR và Quét Mã QR Online: Công Cụ Miễn Phí",
    "Hai công cụ tạo mã QR trong một: mã QR tùy chỉnh và mã QR hình ảnh",
    "Khám phá ví dụ mã QR",
    "Sẵn sàng để mở rộng",
    "Vì sao chọn QR STUDIO để thiết kế mã QR, chia sẻ nội dung và quản lý chiến dịch",
    "Tất cả loại mã QR được QR STUDIO hỗ trợ",
    "Câu hỏi thường gặp về mã QR",
    "Tạo mã QR tùy chỉnh theo thương hiệu của bạn",
  ]) {
    expect(html).toContain(heading);
  }
  expect(html).toContain("<details");
  expect(html).not.toContain("1.947");
  expect(html).not.toContain("99,94%");
  expect(html).not.toContain("/tao-ma-qr-cho-link/");
  expect(html).not.toContain("Realtime, quốc gia/thành phố, bản đồ quét");
  expect(html).not.toContain("Thương hiệu & tên miền riêng");
  expect(html).not.toContain("Tích hợp, API & webhook");
  expect(html).not.toContain("Đang tải Wizard");

  await page.goto("/");
  await expect(page).toHaveTitle(HOME_SEO_TITLE);
  await expect(page.locator("h1")).toContainText("Tạo mã QR miễn phí với logo và thiết kế tùy chỉnh");
  const hero = page.locator("h1").locator("..");
  await expect(hero).toContainText("Tạo QR Code cho liên kết, WiFi, PDF");
  await expect(page.locator("#tao-qr")).toBeVisible();
  const qrEditor = page.locator("[data-public-editor]");
  await expect(qrEditor.locator(".public-qr-heading > span")).toHaveText(["1", "2", "3", "4"]);
  await expect(qrEditor.locator(".public-preview-heading > span")).toHaveText("5");
  await expect(page.locator('#tao-qr dialog button[aria-disabled="true"]')).toHaveCount(0);
  await expect(page.locator("#tinh-nang")).toHaveCount(1);
  await expect(page.locator("#bang-gia")).toHaveCount(1);
  await expect(page.locator("#cau-hoi")).toHaveCount(1);
  const heroBox = await hero.boundingBox();
  const creatorBox = await page.locator("#tao-qr").boundingBox();
  expect(heroBox).not.toBeNull();
  expect(creatorBox).not.toBeNull();
  expect(creatorBox!.y).toBeGreaterThan(heroBox!.y + heroBox!.height - 1);
  expect(creatorBox!.y).toBeLessThan(page.viewportSize()!.height);
});

for (const viewport of [
  { width: 320, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1024, height: 900 },
  { width: 1440, height: 900 },
]) {
  test(`homepage wizard fits the ${viewport.width}px viewport after reload`, async ({ page }) => {
    await page.goto("/");
    await page.setViewportSize(viewport);
    await page.reload();
    await expect(page.locator("#dat-ten-qr").getByRole("textbox", { name: "Tên mã QR" })).toBeVisible();
    const responsiveCreator = await page.locator("#tao-qr").boundingBox();
    expect(responsiveCreator).not.toBeNull();
    expect(responsiveCreator!.y).toBeLessThan(viewport.height);
    expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(viewport.width);

    const spacedText = await page.locator("header, main, footer").evaluateAll((roots) =>
      roots.flatMap((root) => Array.from(root.querySelectorAll<HTMLElement>("*")))
        .filter((element) => Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()))
        .filter((element) => element.getClientRects().length > 0)
        .filter((element) => !["normal", "0px"].includes(getComputedStyle(element).letterSpacing))
        .map((element) => element.textContent?.slice(0, 80)),
    );
    expect(spacedText).toEqual([]);
  });
}

test("homepage comparison, gallery and capabilities respond to input", async ({ page }) => {
  await page.goto("/");
  const comparison = page.locator('#qr-tinh-dong input[type="range"]');
  await comparison.focus();
  await comparison.press("ArrowRight");
  await expect(comparison).toHaveValue("51");

  const gallery = page.locator("#ung-dung");
  await gallery.getByRole("button", { name: "Tạm dừng thư viện ảnh" }).click();
  await expect(gallery.getByRole("button", { name: "Tiếp tục thư viện ảnh" })).toBeVisible();
  await expect(gallery.locator("[data-paused]")).toHaveCount(1);

  const formats = page.locator("#gioi-thieu").getByRole("button", { name: /định dạng xuất/i });
  await formats.click();
  await expect(formats).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#gioi-thieu [aria-live="polite"] strong')).toHaveText("5");
  await expect(page.locator("#thiet-ke-qr")).toHaveCount(1);
});

test("homepage quick starts open the selected form in Vietnamese and English", async ({ page }) => {
  test.setTimeout(60_000);
  for (const { route, width } of [{ route: "/", width: 1440 }, { route: "/en", width: 390 }]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    const canonical = page.locator('link[rel="canonical"]');
    const canonicalHref = await canonical.getAttribute("href");
    expect(canonicalHref).toBeTruthy();

    for (const type of ["url", "pdf", "links"]) {
      const target = `${route}?type=${type}#tao-qr`;
      await page.goto(target);
      await expect(page).toHaveURL(new URL(target, page.url()).href);
      await expect(page.getByTestId(`content-form-${type}`)).toBeVisible();
      await expect(page.getByRole("tab", { name: route === "/" ? "Mã QR" : "QR code", exact: true }).first()).toHaveAttribute("aria-selected", "true");
      await expect(canonical).toHaveAttribute("href", canonicalHref!);
    }
  }

  for (const search of ["type=wifi", "type=url&type=links"]) {
    await page.goto(`/?${search}#tao-qr`);
    await expect(page.locator("#tao-qr dialog button[aria-disabled=true]")).toHaveCount(0);
    await expect(page.locator('[data-tool-tab][aria-selected=true]')).toHaveCount(1);
  }
});

test("pricing table uses USD outside Vietnamese", async ({ page }) => {
  await page.goto("/en/pricing");

  const monthly = page.locator("#marketing-pricing-monthly-panel");
  await expect(monthly).toContainText("$6.00");
  await expect(monthly).toContainText("$9.00");
  await expect(monthly).not.toContainText("149.000");
  await expect(monthly).not.toContainText("229.000");

  await page.locator('label[for="marketing-pricing-yearly"]').click();
  const yearly = page.locator("#marketing-pricing-yearly-panel");
  await expect(yearly).toContainText("$4.00");
  await expect(yearly).toContainText("$6.00");
  await expect(yearly).not.toContainText("99.000");
  await expect(yearly).not.toContainText("159.000");
});

test("homepage publishes factual product schema and a working social image", async ({ page, request }) => {
  for (const [route, currency, prices] of [
    ["/", "VND", [PLANS.free.priceMonthly, PLANS.pro.priceMonthly, PLANS.premium.priceMonthly]],
    ["/en", "USD", [PLANS.free.priceUsdMonthly / 100, PLANS.pro.priceUsdMonthly / 100, PLANS.premium.priceUsdMonthly / 100]],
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

    await expect(page.locator("#gioi-thieu")).toContainText("11");
    await expect(page.locator("#loai-ma-qr")).toContainText("Wi");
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

test("homepage guests can edit every Pro QR type immediately and resume a safe draft", async ({ page }) => {
  // Opening all eight editors can take a minute on CI before the draft round trip.
  test.setTimeout(120_000);
  await page.goto("/");
  await page.getByRole("button", { name: "Từ chối", exact: true }).click();
  const wizard = page.locator("#tao-qr");
  const more = wizard.getByRole("button", { name: "XEM THÊM" });
  const picker = wizard.getByRole("dialog");
  const types = [
    ["bio", "BIO & VCard"], ["landing", "Landing page"], ["gallery", "Hình ảnh"],
    ["menu", "Thực đơn"], ["app", "Ứng dụng"], ["coupon", "Phiếu giảm giá"],
    ["social", "Social"], ["wifi", "Wi‑Fi"],
  ] as const;
  for (const [id, label] of types) {
    await more.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await more.click();
    await expect(picker.locator('button[aria-disabled="true"], .lucide-lock')).toHaveCount(0);
    await expect(picker.getByText("Dùng thử 14 ngày", { exact: true })).toHaveCount(
      process.env.PRO_TRIAL_ENABLED === "true" ? 8 : 0,
    );
    await picker.getByRole("button", { name: new RegExp(`^${label}`) }).click();
    await expect(page.getByTestId(`content-form-${id}`)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  const wifi = page.getByTestId("content-form-wifi");
  await wifi.getByRole("textbox").first().fill("Guest network");
  await wifi.locator('input[type="password"]').fill("temporary-wifi-secret");
  await wizard.getByRole("button", { name: "Lưu và đăng nhập" }).click();
  await expect(wizard.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  const draft = await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"));
  expect(draft).not.toContain("temporary-wifi-secret");
  expect(JSON.parse(draft!).state.type).toBe("wifi");
  await page.reload();
  await wizard.getByRole("button", { name: "Khôi phục" }).click();
  await expect(wifi.getByRole("textbox").first()).toHaveValue("Guest network");
  await expect(wifi.locator('input[type="password"]')).toHaveValue("");
});

test("guest wizard keeps a complete links draft before authentication", async ({ page }) => {
  test.setTimeout(90_000);
  const uploadRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/workspaces//files")) uploadRequests.push(request.url());
  });

  await page.goto("/");
  await page.getByRole("button", { name: "XEM THÊM", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Danh sách liên kết", exact: true }).click();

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

  await page.getByRole("button", { name: "Phong cách", exact: true }).click();
  await page.locator('[data-frame-option="badge"]').click();
  await page.getByLabel("Tên mã QR", { exact: true }).fill("Links draft");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();

  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toContain(
    "https://example.com/blog",
  );
  expect(uploadRequests).toEqual([]);

  await page.getByLabel("Tên mã QR", { exact: true }).fill("Links draft updated");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem("qrstudio:home-wizard:v1"))).toContain("Links draft updated");

  await page.reload();
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  await expect(page.getByLabel("Tên mã QR", { exact: true })).toHaveValue("Links draft updated");
  const restored = page.getByTestId("content-form-links");
  await expect(restored.locator("input").first()).toHaveValue("Link hub");
  await expect(restored.locator("textarea")).toHaveValue("Mô tả đầy đủ");
  await expect(restored.getByLabel("URL liên kết 2")).toHaveValue("https://example.com/blog");
  await expect(restored.getByLabel("URL social 1")).toHaveValue("https://instagram.com/demo");
});

test("step 4 suggests a name per QR type, respects manual edits and resumes automatic naming", async ({ page }) => {
  test.setTimeout(60_000);
  const clickTypeButton = async (label: string) => {
    const button = page.getByRole("button", { name: label, exact: true });
    // Scrolling back from step 4 can put the type selector behind the sticky header.
    await button.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await button.click();
  };
  await page.goto("/", { waitUntil: "domcontentloaded" });
  // The server-rendered inputs are visible before the wizard handles edits.
  await page.locator('#preview-panel-qr [data-qr-renderer][data-status="ready"]').waitFor();
  const name = page.getByLabel("Tên mã QR", { exact: true });
  const url = page.getByTestId("content-form-url").getByRole("textbox");
  await url.fill("https://qr-stu.com");
  await expect(name).toHaveValue("QR-web-qr-stu");
  await name.fill("Trang chủ của tôi");
  await url.fill("https://www.example.com/offer?utm_source=print");
  await expect(name).toHaveValue("Trang chủ của tôi");

  await clickTypeButton("XEM THÊM");
  await page.getByRole("dialog").getByRole("button", { name: "PDF", exact: true }).click();
  const title = page.getByTestId("content-form-pdf").locator("input").first();
  await title.fill("Tài liệu 2026");
  await expect(name).toHaveValue("PDF-tai-lieu-2026");
  await title.fill("Đề án 2027");
  await expect(name).toHaveValue("PDF-de-an-2027");

  await clickTypeButton("URL WEBSITE");
  await expect(name).toHaveValue("Trang chủ của tôi");
  await name.clear();
  await name.blur();
  await expect(name).toHaveValue("QR-web-example");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  await expect(name).toHaveValue("QR-web-example");
  await url.fill("https://qr-stu.com");
  await expect(name).toHaveValue("QR-web-qr-stu");
});

test("guest PDF can defer its upload until after authentication", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "XEM THÊM", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "PDF", exact: true }).click();
  await expect(page.getByTestId("content-form-pdf")).toContainText("cần đăng nhập");
  await page.getByTestId("content-form-pdf").locator("input").first().fill("Tài liệu demo");
  await page.getByLabel("Tên mã QR", { exact: true }).fill("PDF draft");
  await page.getByRole("button", { name: "Lưu và đăng nhập", exact: true }).click();
  await expect(page.getByText("Bản nháp đã được giữ lại")).toBeVisible();
});

test("switches back to the QR preview when design geometry changes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "Nội dung liên kết" }).getByRole("button", { name: "URL WEBSITE", exact: true }).click();
  await page.getByTestId("content-form-url").getByRole("textbox").fill("https://example.com/preview");
  await expect(page.getByTestId("utm-builder")).toHaveCount(0);
  await page.getByRole("button", { name: "Phong cách", exact: true }).click();

  const qrTab = page.locator(".public-qr-preview").getByRole("tab", { name: "Mã QR" });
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
