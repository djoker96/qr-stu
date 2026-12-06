import { describe, expect, test } from "bun:test";
import { PUBLIC_ROUTES, localizedPath } from "@/i18n/config.ts";
import { MARKETING_CONTENT } from "@/lib/marketing-content.ts";
import sitemap from "./sitemap.ts";

describe("marketing sitemap", () => {
  test("lists every published locale once with reciprocal alternates", () => {
    const entries = sitemap();
    const published = PUBLIC_ROUTES.filter((route) => route.surface === "marketing" && route.published);
    const expectedUrls = published.flatMap((route) =>
      route.locales.map((locale) => new URL(localizedPath(locale, route.pathname), "https://qr-stu.com").toString()),
    );

    expect(entries.map((entry) => entry.url).sort()).toEqual(expectedUrls.sort());
    expect(entries).toHaveLength(111);

    for (const route of published) {
      const urls = route.locales.map((locale) =>
        new URL(localizedPath(locale, route.pathname), "https://qr-stu.com").toString()
      );
      const expectedAlternates = Object.fromEntries([
        ...route.locales.map((locale, index) => [locale, urls[index]]),
        ["x-default", new URL(localizedPath("vi", route.pathname), "https://qr-stu.com").toString()],
      ]);
      for (const url of urls) {
        const entry = entries.find((candidate) => candidate.url === url);
        expect(entry?.alternates?.languages).toEqual(expectedAlternates);
      }
    }
  });

  test("uses each article edition's actual update date and omits unknown dates", () => {
    const entries = sitemap();
    const datedUrls = new Set<string>();
    for (const [pathname, editions] of Object.entries(MARKETING_CONTENT)) {
      for (const locale of ["vi", "en"] as const) {
        const page = editions[locale];
        if (page?.kind !== "guide") continue;
        const url = new URL(localizedPath(locale, pathname), "https://qr-stu.com").toString();
        datedUrls.add(url);
        expect(entries.find((entry) => entry.url === url)?.lastModified, url).toBe(page.updatedAt);
        expect(page.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
    expect(datedUrls.size).toBe(81);
    for (const entry of entries) {
      if (!datedUrls.has(entry.url)) expect(entry).not.toHaveProperty("lastModified");
    }
  });

  test("contains only the production marketing origin and public pages", () => {
    const entries = sitemap();
    const serialized = JSON.stringify(entries);
    expect(serialized).not.toMatch(/localhost|dashboard|manager|\/scan(?:\/|\")|\/login|\/register|\/admin|\/workspaces/);
    for (const slug of ["print-qr-code", "qr-code-not-scanning"]) expect(serialized).toContain(`/en/guides/${slug}`);
    for (const slug of ["bank-transfer-qr-code", "qr-code-without-sign-up", "attendance-qr-code", "event-check-in-qr-code"]) expect(serialized).not.toContain(`/blog/${slug}`);
    for (const slug of ["google-review-qr-code"]) {
      expect(entries.some((entry) => new URL(entry.url).pathname === `/guides/${slug}`)).toBe(true);
      expect(serialized).not.toContain(`/en/guides/${slug}`);
    }
    for (const entry of sitemap()) expect(new URL(entry.url).origin).toBe("https://qr-stu.com");
  });
});
