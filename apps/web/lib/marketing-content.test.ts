import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { getPublicRoute } from "@/i18n/config";
import { MARKETING_CONTENT, PUBLISHED_MARKETING_PATHS } from "./marketing-content";
import { QR_STUDIO_GUIDES } from "./qr-studio-guides";

describe("marketing content registry", () => {
  test("contains Vietnamese and English content for all published marketing routes", () => {
    expect(PUBLISHED_MARKETING_PATHS).toHaveLength(24);
    expect(new Set(PUBLISHED_MARKETING_PATHS).size).toBe(24);
    for (const pathname of PUBLISHED_MARKETING_PATHS) {
      expect(getPublicRoute(pathname)).toMatchObject({ published: true, locales: ["vi", "en"] });
      for (const locale of ["vi", "en"] as const) {
        const page = MARKETING_CONTENT[pathname]?.[locale];
        expect(page?.title, `${locale}:${pathname}`).toBeTruthy();
        expect(page?.description, `${locale}:${pathname}`).toBeTruthy();
        expect(page?.primaryCta.href, `${locale}:${pathname}`).toMatch(/^\//);
      }
    }
  });

  test("links only to published marketing content or existing product routes", () => {
    const allowedProductPaths = new Set(["/", "/register", "/downloads/qr-stu-sample-document.pdf", "/downloads/qr-stu-bulk-sample.csv"]);
    for (const localized of Object.values(MARKETING_CONTENT)) {
      for (const page of Object.values(localized)) {
        const links = [
          page.primaryCta,
          ...(page.secondaryCta ? [page.secondaryCta] : []),
          ...(page.kind === "landing" || page.kind === "guide" ? page.related : []),
          ...(page.kind === "guides" ? page.groups.flatMap((group) => group.links) : []),
        ];
        for (const link of links) {
          const pathname = link.href.split("#", 1)[0] || "/";
          expect(allowedProductPaths.has(pathname) || getPublicRoute(pathname)?.published, link.href).toBe(true);
        }
      }
    }
  });

  test("links all eighteen guide articles once from each localized hub", () => {
    for (const locale of ["vi", "en"] as const) {
      const hub = MARKETING_CONTENT["/guides"]?.[locale];
      expect(hub?.kind).toBe("guides");
      if (hub?.kind !== "guides") throw new Error("missing guides hub");
      const links = hub.groups.flatMap((group) => group.links).map((link) => link.href);
      const guides = PUBLISHED_MARKETING_PATHS.filter((path) => MARKETING_CONTENT[path]?.[locale].kind === "guide");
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
});
