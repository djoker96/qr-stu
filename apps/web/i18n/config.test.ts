import { describe, expect, test } from "bun:test";
import {
  LOCALES,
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
});
