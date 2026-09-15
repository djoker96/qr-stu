import { describe, expect, test } from "bun:test";
import { TIMEZONE_OPTIONS, isSupportedTimezone } from "./timezones.ts";

describe("workspace timezone options", () => {
  test("exposes the complete runtime IANA timezone list and UTC", () => {
    const values = TIMEZONE_OPTIONS.map((option) => option.value);

    expect(values[0]).toBe("UTC");
    expect(values).toContain("Asia/Ho_Chi_Minh");
    expect(values).toContain("America/New_York");
    expect(values.length).toBeGreaterThan(100);
    expect(new Set(values).size).toBe(values.length);
    expect(isSupportedTimezone("Europe/Paris")).toBe(true);
    expect(isSupportedTimezone("Mars/Olympus")).toBe(false);
  });
});
