import { test, expect, describe } from "bun:test";
import { nextPeriodEnd } from "../src/plans.ts";

describe("nextPeriodEnd", () => {
  test("monthly: returns now + ~30 days", () => {
    const now = new Date("2026-06-14T08:00:00Z");
    const end = nextPeriodEnd("monthly", now);
    const diffMs = end.getTime() - now.getTime();
    // 30 days in ms = 30 * 86400000 = 2_592_000_000
    expect(diffMs).toBe(30 * 86400000);
  });

  test("yearly: returns now + ~365 days", () => {
    const now = new Date("2026-06-14T08:00:00Z");
    const end = nextPeriodEnd("yearly", now);
    const diffMs = end.getTime() - now.getTime();
    expect(diffMs).toBe(365 * 86400000);
  });

  test("monthly works on month boundary", () => {
    const now = new Date("2026-01-31T00:00:00Z");
    const end = nextPeriodEnd("monthly", now);
    // Simple: 30 days from now regardless of month
    const diffMs = end.getTime() - now.getTime();
    expect(diffMs).toBe(30 * 86400000);
  });
});
