import { test, expect, describe } from "bun:test";
import { computeDiscount } from "../src/coupon/validate.ts";

describe("computeDiscount", () => {
  test("fixed: subtracts exact value", () => {
    expect(computeDiscount(199_000, "fixed", 50_000)).toBe(50_000);
  });

  test("fixed: clamp to baseAmount when discount > price", () => {
    expect(computeDiscount(30_000, "fixed", 50_000)).toBe(30_000);
  });

  test("percent: 20% of 199_000 = 39_800", () => {
    expect(computeDiscount(199_000, "percent", 20)).toBe(39_800);
  });

  test("percent: 100% = full amount", () => {
    expect(computeDiscount(199_000, "percent", 100)).toBe(199_000);
  });

  test("percent: rounds down to integer VND", () => {
    expect(computeDiscount(199_000, "percent", 33)).toBe(65_670);
  });

  test("fixed 0 = no discount", () => {
    expect(computeDiscount(199_000, "fixed", 0)).toBe(0);
  });
});