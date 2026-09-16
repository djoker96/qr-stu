import { describe, expect, test } from "bun:test";
import { currencyForLocale, planPricing } from "./plan-copy.ts";

describe("pricing currency by locale", () => {
  test("uses VND only for Vietnamese and USD for every other supported locale", () => {
    expect(currencyForLocale("vi")).toBe("VND");
    expect(currencyForLocale("vi-VN")).toBe("VND");
    expect(currencyForLocale("en")).toBe("USD");
    expect(currencyForLocale("fr")).toBe("USD");
  });

  test("formats the selected catalog currency for monthly and yearly prices", () => {
    const pro = planPricing("pro", "en-US");
    expect(pro.monthly).toBe("$6.00");
    expect(pro.yearlyMonthly).toBe("$4.00");
    expect(planPricing("pro", "vi").monthly).toBe("149.000đ");
  });
});
