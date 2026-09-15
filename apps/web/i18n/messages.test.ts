import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALES } from "./config.ts";

function keys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

describe("message catalogs", () => {
  test("all supported locales have the same message keys as vi", () => {
    const root = join(import.meta.dir, "..", "messages");
    const source = keys(JSON.parse(readFileSync(join(root, "vi.json"), "utf8"))).sort();
    for (const locale of LOCALES) {
      const actual = keys(JSON.parse(readFileSync(join(root, `${locale}.json`), "utf8"))).sort();
      expect(actual).toEqual(source);
    }
  });

  test("all supported locales expose Premium instead of the retired Business plan", () => {
    const root = join(import.meta.dir, "..", "messages");
    for (const locale of LOCALES) {
      const home = JSON.parse(readFileSync(join(root, `${locale}.json`), "utf8")).Home;
      expect(home.planPremiumName).toBe("Premium");
      expect(home.planPremiumCta).toContain("Premium");
      expect(home.planBusinessName).toBeUndefined();
    }
  });
});
