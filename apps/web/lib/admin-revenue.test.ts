import { describe, expect, test } from "bun:test";
import { parseRevenueFilters } from "./admin-revenue";

describe("admin revenue filters", () => {
  test("defaults to 30 calendar days in Vietnam", () => {
    const result = parseRevenueFilters(new URLSearchParams(), new Date("2026-09-24T17:15:00Z"));
    expect(result?.to).toBe("2026-09-25");
    expect(result?.from).toBe("2026-08-27");
  });
  test("rejects invalid and oversized ranges", () => {
    expect(parseRevenueFilters(new URLSearchParams("from=2026-02-30&to=2026-03-01"))).toBeNull();
    expect(parseRevenueFilters(new URLSearchParams("from=2025-01-01&to=2026-12-31"))).toBeNull();
  });
});
