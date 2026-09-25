import { describe, expect, test } from "bun:test";
import { getPublicRoute } from "@/i18n/config";
import { MARKETING_CONTENT, PUBLISHED_MARKETING_PATHS } from "./marketing-content";

describe("marketing content registry", () => {
  test("contains one Vietnamese and English page for every published T17-T26/T29/T30 route", () => {
    expect(PUBLISHED_MARKETING_PATHS).toHaveLength(12);
    expect(new Set(PUBLISHED_MARKETING_PATHS).size).toBe(12);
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

  test("publishes exactly six guide articles in the guides hub", () => {
    for (const locale of ["vi", "en"] as const) {
      const hub = MARKETING_CONTENT["/guides"]?.[locale];
      expect(hub?.kind).toBe("guides");
      if (hub?.kind !== "guides") throw new Error("missing guides hub");
      expect(hub.groups.flatMap((group) => group.links)).toHaveLength(6);
    }
  });
});
