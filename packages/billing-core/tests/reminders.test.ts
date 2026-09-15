import { describe, expect, test } from "bun:test";
import { billingReminderFor } from "../src/subscription/reminders.ts";

describe("manual SePay billing reminders", () => {
  const end = new Date("2026-09-08T00:00:00Z");
  test("reminds at 7, 3 and 1 days", () => {
    expect(billingReminderFor(end, new Date("2026-09-01T00:00:00Z"))).toBe("7d");
    expect(billingReminderFor(end, new Date("2026-09-05T00:00:00Z"))).toBe("3d");
    expect(billingReminderFor(end, new Date("2026-09-07T00:00:00Z"))).toBe("1d");
  });

  test("uses a three-day grace bucket after the due date", () => {
    expect(billingReminderFor(end, new Date("2026-09-09T00:00:00Z"))).toBe("grace");
    expect(billingReminderFor(end, new Date("2026-09-12T00:00:00Z"))).toBe("expired");
  });
});
