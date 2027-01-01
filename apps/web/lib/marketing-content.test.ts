import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { getPublicRoute } from "@/i18n/config";
import { workspaceQrType } from "./qr-entry";
import { getMarketingContent, MARKETING_CONTENT, PUBLISHED_MARKETING_PATHS } from "./marketing-content";
import { QR_STUDIO_GUIDES } from "./qr-studio-guides";
import { BUSINESS_QR_GUIDES } from "./business-qr-guides";
import { CHANNEL_DOCUMENT_GUIDES } from "./channel-document-guides";
import { BLOG_TOPIC_GROUPS, QR_BLOG_CONTENT } from "./qr-blog-content";
import { QR_PRINT_GUIDES } from "./qr-print-guides";

describe("marketing content registry", () => {
  test("trial offers and FAQ follow the rollout flag in both published languages", () => {
    const saved = process.env.PRO_TRIAL_ENABLED;
    try {
      for (const locale of ["vi", "en"] as const) {
        process.env.PRO_TRIAL_ENABLED = "true";
        const page = getMarketingContent("/pricing", locale);
        if (page?.kind !== "pricing") throw new Error("Pricing missing");
        expect(page.trialCta).toContain("14");
        expect(page.faq.some(item => item.answer.includes("14"))).toBe(true);
        process.env.PRO_TRIAL_ENABLED = "false";
        const disabled = getMarketingContent("/pricing", locale);
        if (disabled?.kind !== "pricing") throw new Error("Pricing missing");
        expect(disabled.trialCta).toBeUndefined();
      }
    } finally {
      if (saved === undefined) delete process.env.PRO_TRIAL_ENABLED;
      else process.env.PRO_TRIAL_ENABLED = saved;
    }
  });

  test("publishes only the languages with complete content for each route", () => {
    expect(PUBLISHED_MARKETING_PATHS).toHaveLength(54);
    expect(new Set(PUBLISHED_MARKETING_PATHS).size).toBe(54);
    for (const pathname of PUBLISHED_MARKETING_PATHS) {
      const route = getPublicRoute(pathname);
      expect(route?.published).toBe(true);
      expect(route?.locales).toContain("vi");
      for (const locale of ["vi", "en"] as const) {
        const page = MARKETING_CONTENT[pathname]?.[locale];
        if (!route?.locales.includes(locale)) {
          expect(page).toBeUndefined();
          continue;
        }
        expect(page?.title, `${locale}:${pathname}`).toBeTruthy();
        expect(page?.description, `${locale}:${pathname}`).toBeTruthy();
        expect(page?.primaryCta.href, `${locale}:${pathname}`).toMatch(/^\//);
      }
    }
  });

  test("ships a local cover for every published marketing page", () => {
    for (const pathname of [...PUBLISHED_MARKETING_PATHS, "/about", "/privacy", "/terms"]) {
      expect(existsSync(new URL(`../public/marketing/covers${pathname}.webp`, import.meta.url)), pathname).toBe(true);
    }
  });

  test("links only to published marketing content or existing product routes", () => {
    const allowedProductPaths = new Set(["/", "/register", "/downloads/qr-stu-sample-document.pdf", "/downloads/qr-stu-bulk-sample.csv"]);
    for (const localized of Object.values(MARKETING_CONTENT)) {
      for (const locale of ["vi", "en"] as const) {
        const page = localized[locale];
        if (!page) continue;
        const links = [
          page.primaryCta,
          ...(page.secondaryCta ? [page.secondaryCta] : []),
          ...(page.kind === "landing" || page.kind === "guide" ? page.related : []),
          ...(page.kind === "landing" || page.kind === "guide" ? page.sections.flatMap((section) => section.paragraphs?.flatMap((paragraph) => typeof paragraph === "string" ? [] : paragraph.filter((part) => typeof part !== "string")) ?? []) : []),
          ...(page.kind === "guides" ? page.groups.flatMap((group) => group.links) : []),
        ];
        for (const link of links) {
          const url = new URL(link.href, "https://qr-stu.com");
          const pathname = url.pathname;
          expect(url.origin, link.href).toBe("https://qr-stu.com");
          expect(link.label.trim()).toBeTruthy();
          expect(link.href).not.toMatch(/utm_|^\/en\//);
          if (pathname === "/workspaces") {
            expect(workspaceQrType(url.searchParams.get("createQr")), link.href).toBeDefined();
            continue;
          }
          expect(allowedProductPaths.has(pathname) || getPublicRoute(pathname)?.published, link.href).toBe(true);
          if (!allowedProductPaths.has(pathname)) expect(getPublicRoute(pathname)?.locales).toContain(locale);
          const hash = link.href.split("#")[1];
          if (hash && pathname !== "/") {
            const destination = MARKETING_CONTENT[pathname]?.[locale];
            if (hash === "tao-qr" && destination?.kind === "landing" && destination.creatorType) continue;
            expect(destination && "sections" in destination && destination.sections.some((section, index) => (section.id ?? `section-${index + 1}`) === hash), link.href).toBe(true);
          }
        }
      }
    }
  });

  test("links 30 Vietnamese and 29 English guides once from their hubs", () => {
    for (const locale of ["vi", "en"] as const) {
      const hub = MARKETING_CONTENT["/guides"]?.[locale];
      expect(hub?.kind).toBe("guides");
      if (hub?.kind !== "guides") throw new Error("missing guides hub");
      const links = hub.groups.flatMap((group) => group.links).map((link) => link.href);
      const guides = PUBLISHED_MARKETING_PATHS.filter((path) => path.startsWith("/guides/") && MARKETING_CONTENT[path]?.[locale]?.kind === "guide");
      expect(guides).toHaveLength(locale === "vi" ? 30 : 29);
      expect(links.sort()).toEqual(guides.sort());
    }
  });

  test("ships twelve distinct bilingual briefs with real local screenshots and complete links", () => {
    expect(Object.keys(QR_STUDIO_GUIDES)).toHaveLength(12);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const localized of Object.values(QR_STUDIO_GUIDES)) {
      for (const [locale, page] of Object.entries(localized)) {
        expect(page.seoTitle?.match(/QR STUDIO/g)).toHaveLength(1);
        expect(titles.has(page.seoTitle!), page.seoTitle).toBe(false);
        expect(descriptions.has(page.description), page.description).toBe(false);
        titles.add(page.seoTitle!);
        descriptions.add(page.description);
        expect(page.sections.length).toBeGreaterThanOrEqual(5);
        expect(page.sources.length).toBeGreaterThan(0);
        expect(page.related.some((link) => link.href === "/guides")).toBe(true);
        expect(page.related.filter((link) => link.href.startsWith("/guides/")).length).toBeGreaterThanOrEqual(2);
        expect(page.imageAlt).toBeTruthy();
        expect(page.imageCaption).toMatch(/demo|local/i);
        expect(page.image).toEndWith(`-${locale}.png`);
        expect(existsSync(new URL(`../public${page.image}`, import.meta.url)), page.image).toBe(true);
      }
    }
  });

  test.each([
    ["business", BUSINESS_QR_GUIDES, 6, 11],
    ["channels and documents", CHANNEL_DOCUMENT_GUIDES, 4, 8],
  ] as const)("ships complete %s guides with distinct metadata and evidence", (_name, guides, topics, count) => {
    expect(Object.keys(guides)).toHaveLength(topics);
    const editions = Object.values(guides).flatMap((content) => Object.entries(content));
    expect(editions).toHaveLength(count);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [locale, page] of editions) {
      expect(page.seoTitle?.match(/QR STUDIO/g)).toHaveLength(1);
      expect(titles.has(page.seoTitle!), page.seoTitle).toBe(false);
      expect(descriptions.has(page.description), page.description).toBe(false);
      titles.add(page.seoTitle!);
      descriptions.add(page.description);
      expect(page.lead).toBeTruthy();
      expect(page.sections.length).toBeGreaterThanOrEqual(6);
      expect(page.sources.length).toBeGreaterThan(0);
      expect(page.related.some((link) => link.href === "/guides")).toBe(true);
      expect(page.related.filter((link) => link.href.startsWith("/guides/")).length).toBeGreaterThanOrEqual(2);
      expect(page.imageAlt).toBeTruthy();
      expect(page.imageCaption).toMatch(/demo|local/i);
      expect(page.image).toEndWith(`-${locale}.png`);
      expect(existsSync(new URL(`../public${page.image}`, import.meta.url)), page.image).toBe(true);
    }
  });

  test("publishes eleven bilingual blog topics and two source-based print guides", () => {
    expect(Object.keys(QR_BLOG_CONTENT)).toHaveLength(11);
    expect(Object.keys(QR_PRINT_GUIDES)).toHaveLength(2);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [pathname, editions] of Object.entries({ ...QR_BLOG_CONTENT, ...QR_PRINT_GUIDES })) {
      for (const [locale, page] of Object.entries(editions)) {
        expect(page.seoTitle?.match(/QR STUDIO/g), pathname).toHaveLength(1);
        expect(titles.has(page.seoTitle!)).toBe(false);
        expect(descriptions.has(page.description)).toBe(false);
        titles.add(page.seoTitle!);
        descriptions.add(page.description);
        expect(page.lead).toBeTruthy();
        expect(page.sections.length).toBeGreaterThanOrEqual(5);
        expect(page.sources.length).toBeGreaterThan(0);
        expect(page.related.some((link) => link.href === "/blog")).toBe(true);
        expect(page.imageAlt).toBeTruthy();
        expect(page.imageCaption).toBeTruthy();
        expect(page.image).toEndWith(`-${locale}.png`);
        expect(existsSync(new URL(`../public${page.image}`, import.meta.url)), page.image).toBe(true);
      }
    }
  });

  test("curates 29 bilingual topics into five blog groups with no orphaned new articles", () => {
    const selected: string[] = BLOG_TOPIC_GROUPS.flatMap((group) => [...group.paths]);
    expect(selected).toHaveLength(29);
    expect(new Set(selected).size).toBe(29);
    for (const locale of ["vi", "en"] as const) {
      const hub = MARKETING_CONTENT["/blog"]?.[locale];
      if (hub?.kind !== "guides") throw new Error("missing blog hub");
      expect(hub.groups).toHaveLength(5);
      expect(hub.groups.flatMap((group) => group.links.map((link) => link.href))).toEqual(selected);
      for (const pathname of selected) expect(MARKETING_CONTENT[pathname]?.[locale]?.kind).toBe("guide");
      for (const pathname of Object.keys(QR_BLOG_CONTENT)) expect(selected).toContain(pathname);
      const overview = QR_BLOG_CONTENT["/blog/how-to-create-a-qr-code"]![locale];
      expect(overview.sections.map((section) => section.id)).toEqual(expect.arrayContaining(["on-mobile", "on-desktop"]));
    }
  });

  test("keeps four complete bilingual drafts outside public content", () => {
    for (const slug of ["bank-transfer-qr-code", "qr-code-without-sign-up", "attendance-qr-code", "event-check-in-qr-code"]) {
      expect(MARKETING_CONTENT[`/blog/${slug}`]).toBeUndefined();
      expect(getPublicRoute(`/blog/${slug}`)?.published).toBe(false);
      for (const locale of ["vi", "en"]) expect(existsSync(new URL(`../../../docs/content-drafts/${slug}.${locale}.md`, import.meta.url))).toBe(true);
    }
  });
});
