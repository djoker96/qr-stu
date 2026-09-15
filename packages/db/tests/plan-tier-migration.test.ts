import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("plan tier migration", () => {
  test("renames Business to Premium without keeping a compatibility enum value", () => {
    const migration = readFileSync(
      join(import.meta.dir, "..", "drizzle", "0014_rename_business_to_premium.sql"),
      "utf8",
    );
    const schema = readFileSync(join(import.meta.dir, "..", "src", "schema.ts"), "utf8");

    expect(migration).toContain("RENAME VALUE 'business' TO 'premium'");
    expect(schema).toContain('["free", "pro", "premium", "enterprise"]');
    expect(schema).not.toContain('["free", "pro", "business", "enterprise"]');
  });
});
