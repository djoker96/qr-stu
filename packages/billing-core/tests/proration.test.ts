import { test, expect, describe } from "bun:test";
import { prorationCredit, upgradeAmountDue, priceFor } from "../src/plans.ts";

describe("proration (áp ngay + theo ngày)", () => {
  test("credit = nửa kỳ còn lại = nửa giá", () => {
    // Pro monthly 199_000, còn 15/30 ngày -> credit ~ 99_500
    expect(prorationCredit("pro", "monthly", 15, 30)).toBe(99_500);
  });

  test("credit = 0 khi hết kỳ", () => {
    expect(prorationCredit("pro", "monthly", 0, 30)).toBe(0);
  });

  test("credit clamp khi daysLeft > period", () => {
    expect(prorationCredit("pro", "monthly", 40, 30)).toBe(priceFor("pro", "monthly"));
  });

  test("free credit = 0", () => {
    expect(prorationCredit("free", "monthly", 15, 30)).toBe(0);
  });

  test("nâng pro->business: trả ngay = giá business - credit pro", () => {
    // còn 15/30 ngày pro: credit 99_500; business monthly 299_000 -> due 199_500
    expect(upgradeAmountDue("pro", "business", "monthly", 15, 30)).toBe(199_500);
  });

  test("upgrade due không âm", () => {
    expect(upgradeAmountDue("business", "free", "monthly", 30, 30)).toBe(0);
  });

  test("enterprise -> báo giá riêng (due 0)", () => {
    expect(upgradeAmountDue("pro", "enterprise", "monthly", 10, 30)).toBe(0);
  });
});
