import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { getPublicRoute } from "@/i18n/config";
import { MARKETING_CONTENT, PUBLISHED_MARKETING_PATHS } from "./marketing-content";
import { QR_STUDIO_GUIDES } from "./qr-studio-guides";
import { BUSINESS_QR_GUIDES } from "./business-qr-guides";

describe("marketing content registry", () => {
  test("publishes only the languages with complete content for each route", () => {
    expect(PUBLISHED_MARKETING_PATHS).toHaveLength(30);
    expect(new Set(PUBLISHED_MARKETING_PATHS).size).toBe(30);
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
          ...(page.kind === "guides" ? page.groups.flatMap((group) => group.links) : []),
        ];
        for (const link of links) {
          const pathname = link.href.split("#", 1)[0] || "/";
          expect(allowedProductPaths.has(pathname) || getPublicRoute(pathname)?.published, link.href).toBe(true);
          if (!allowedProductPaths.has(pathname)) expect(getPublicRoute(pathname)?.locales).toContain(locale);
        }
      }
    }
  });

  test("links 24 Vietnamese and 21 English guides once from their hubs", () => {
    for (const locale of ["vi", "en"] as const) {
      const hub = MARKETING_CONTENT["/guides"]?.[locale];
      expect(hub?.kind).toBe("guides");
      if (hub?.kind !== "guides") throw new Error("missing guides hub");
      const links = hub.groups.flatMap((group) => group.links).map((link) => link.href);
      const guides = PUBLISHED_MARKETING_PATHS.filter((path) => MARKETING_CONTENT[path]?.[locale]?.kind === "guide");
      expect(guides).toHaveLength(locale === "vi" ? 24 : 21);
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

  test("ships six Vietnamese guides and three English editions with distinct metadata and evidence", () => {
    expect(Object.keys(BUSINESS_QR_GUIDES)).toHaveLength(6);
    const editions = Object.values(BUSINESS_QR_GUIDES).flatMap((content) => Object.entries(content));
    expect(editions).toHaveLength(9);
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
});
