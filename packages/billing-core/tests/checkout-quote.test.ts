import { describe, expect, test } from "bun:test";
import { quoteCheckout } from "../src/subscription/quote.ts";

describe("quoteCheckout", () => {
  const now = new Date("2027-01-10T00:00:00Z");

  test("converts Premium monthly to yearly immediately with unused-time credit", () => {
    const quote = quoteCheckout({
      now,
      currency: "VND",
      targetTier: "premium",
      targetCycle: "yearly",
      current: {
        tier: "premium",
        cycle: "monthly",
        periodEnd: new Date("2027-01-17T00:00:00Z"),
      },
    });

    expect(quote).toMatchObject({
      operation: "change",
      originalAmount: 1_908_000,
      creditApplied: 53_433,
      amountDue: 1_854_567,
      daysLeft: 7,
      periodDays: 365,
    });
    expect(quote.periodStart).toEqual(now);
    expect(quote.periodEnd).toEqual(new Date("2028-01-10T00:00:00Z"));
  });

  test("renews the same plan from the existing end date", () => {
    const quote = quoteCheckout({
      now,
      currency: "VND",
      targetTier: "premium",
      targetCycle: "monthly",
      current: {
        tier: "premium",
        cycle: "monthly",
        periodEnd: new Date("2027-01-17T00:00:00Z"),
      },
    });

    expect(quote.operation).toBe("renewal");
    expect(quote.creditApplied).toBe(0);
    expect(quote.periodStart).toEqual(new Date("2027-01-17T00:00:00Z"));
    expect(quote.periodEnd).toEqual(new Date("2027-02-16T00:00:00Z"));
  });

  test("does not carry VND credit into USD", () => {
    const quote = quoteCheckout({
      now,
      currency: "USD",
      targetTier: "premium",
      targetCycle: "yearly",
      current: {
        tier: "premium",
        cycle: "monthly",
        periodEnd: new Date("2027-01-17T00:00:00Z"),
      },
    });

    expect(quote.creditApplied).toBe(0);
    expect(quote.amountDue).toBe(7_200);
  });

  test("does not reinterpret an old USD subscription as VND credit", () => {
    const quote = quoteCheckout({
      now,
      currency: "VND",
      targetTier: "premium",
      targetCycle: "yearly",
      current: {
        tier: "premium",
        cycle: "monthly",
        currency: "USD",
        periodEnd: new Date("2027-01-17T00:00:00Z"),
      },
    });

    expect(quote.creditApplied).toBe(0);
  });
});
