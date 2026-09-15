import { describe, expect, test } from "bun:test";
import { accountTimeZone, analyticsRange, aggregateSeries } from "./qr-detail-analytics.ts";

describe("QR detail analytics period", () => {
  test("falls back when an account timezone is missing or invalid", () => {
    expect(accountTimeZone(null)).toBe("Asia/Ho_Chi_Minh");
    expect(accountTimeZone("Invalid/Timezone")).toBe("Asia/Ho_Chi_Minh");
    expect(accountTimeZone("America/New_York")).toBe("America/New_York");
  });
  test("uses account timezone for inclusive custom dates across DST", () => {
    const range = analyticsRange("custom", new Date("2026-03-20T12:00:00Z"), "America/New_York", "2026-03-08", "2026-03-08");
    expect(range.from?.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(range.to?.toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });

  test("rejects impossible custom dates", () => {
    expect(() => analyticsRange("custom", new Date(), "Asia/Ho_Chi_Minh", "2026-02-30", "2026-03-01")).toThrow(RangeError);
  });

  test("yesterday is bounded by local midnights", () => {
    const range = analyticsRange("1", new Date("2026-09-11T02:00:00Z"), "Asia/Ho_Chi_Minh");
    expect(range.from?.toISOString()).toBe("2026-09-09T17:00:00.000Z");
    expect(range.to?.toISOString()).toBe("2026-09-10T17:00:00.000Z");
  });

  test("aggregates daily points without changing their total", () => {
    const points = [
      { date: "2026-08-31", value: 2 },
      { date: "2026-09-01", value: 3 },
      { date: "2026-09-07", value: 5 },
    ];
    expect(aggregateSeries(points, "week").map((point) => point.value)).toEqual([5, 5]);
    expect(aggregateSeries(points, "month")).toEqual([
      { date: "2026-08-01", value: 2 },
      { date: "2026-09-01", value: 8 },
    ]);
  });
});
