import { describe, expect, test } from "bun:test";
import { escapeCsvCell } from "./csv.ts";

describe("escapeCsvCell", () => {
  test("escapes separators, quotes and spreadsheet formulas", () => {
    expect(escapeCsvCell('a,"b"')).toBe('"a,""b"""');
    expect(escapeCsvCell("=HYPERLINK(\"https://evil\")")).toBe('"\'=HYPERLINK(""https://evil"")"');
    expect(escapeCsvCell("  +1+1")).toBe("'  +1+1");
  });
});
