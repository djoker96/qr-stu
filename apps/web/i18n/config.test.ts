import { describe, expect, test } from "bun:test";
import {
  getPublicRoute,
  LOCALES,
  localizedPublicPath,
  localizedPath,
  negotiateLocale,
  resolveAppLocale,
  stripLocalePrefix,
} from "./config.ts";

describe("locale configuration", () => {
  test("supports the complete public locale list", () => {
    expect(LOCALES).toEqual(["vi", "en", "fr", "es", "de", "ja", "ko", "ru"]);
  });

  test("negotiates supported languages and ignores q=0", () => {
    expect(negotiateLocale("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(negotiateLocale("xx;q=1,en;q=0.8")).toBe("en");
    expect(negotiateLocale("de;q=0,vi;q=0.5")).toBe("vi");
    expect(negotiateLocale(null)).toBe("vi");
  });

  test("builds and parses public locale paths", () => {
    expect(localizedPath("en", "/")).toBe("/en");
    expect(localizedPath("fr", "/privacy")).toBe("/fr/privacy");
    expect(localizedPath("vi", "/login")).toBe("/login");
    expect(stripLocalePrefix("/ja/terms")).toEqual({ locale: "ja", pathname: "/terms" });
    expect(stripLocalePrefix("/dashboard")).toBeNull();
  });

  test("prefers account locale over cookie and browser", () => {
    expect(resolveAppLocale("de", "fr", "ja-JP")).toBe("de");
    expect(resolveAppLocale(null, "fr", "ja-JP")).toBe("fr");
    expect(resolveAppLocale(null, null, "ja-JP")).toBe("ja");
  });

  test("uses one public route registry for published and planned locales", () => {
    expect(getPublicRoute("/")).toMatchObject({
      pathname: "/",
      surface: "marketing",
      locales: LOCALES,
      published: true,
    });
    expect(getPublicRoute("/en/pricing/")).toMatchObject({
      pathname: "/pricing",
      surface: "marketing",
      locales: ["vi", "en"],
      published: true,
      fallbackLocale: "en",
    });
    expect(getPublicRoute("/fr/login")).toMatchObject({
      pathname: "/login",
      surface: "app",
      locales: LOCALES,
      published: true,
    });
    expect(getPublicRoute("/en/not-published")).toBeNull();
  });

  test("keeps unsupported product topics as unpublished drafts", () => {
    for (const pathname of ["/blog/bank-transfer-qr-code", "/blog/qr-code-without-sign-up", "/blog/attendance-qr-code", "/blog/event-check-in-qr-code"]) {
      expect(getPublicRoute(pathname)).toMatchObject({ pathname, published: false });
    }
  });

  test("publishes legal pages only in Vietnamese and English", () => {
    for (const pathname of ["/privacy", "/terms"]) {
      expect(getPublicRoute(pathname)).toMatchObject({
        pathname,
        locales: ["vi", "en"],
        fallbackLocale: "en",
      });
      expect(localizedPublicPath("vi", pathname)).toBe(pathname);
      expect(localizedPublicPath("en", pathname)).toBe(`/en${pathname}`);
      expect(localizedPublicPath("fr", pathname)).toBe(`/en${pathname}`);
    }
    expect(getPublicRoute("/fr")?.locales).toEqual(LOCALES);
  });

  test("publishes About in Vietnamese and English with English fallback", () => {
    expect(getPublicRoute("/about")).toMatchObject({
      pathname: "/about",
      surface: "marketing",
      locales: ["vi", "en"],
      published: true,
      fallbackLocale: "en",
    });
    expect(localizedPublicPath("vi", "/about")).toBe("/about");
    expect(localizedPublicPath("en", "/about")).toBe("/en/about");
    expect(localizedPublicPath("fr", "/about")).toBe("/en/about");
  });
});
