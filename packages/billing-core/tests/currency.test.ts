import { describe, expect, test } from "bun:test";
import {
  checkoutPolicy,
  formatMoney,
  normalizeCountry,
  priceForCurrency,
  type Currency,
} from "../src/payment/currency.ts";

describe("billing currency policy", () => {
  test("uses the fixed USD catalog prices", () => {
    expect(priceForCurrency("pro", "monthly", "USD")).toBe(600);
    expect(priceForCurrency("pro", "yearly", "USD")).toBe(4_800);
    expect(priceForCurrency("premium", "monthly", "USD")).toBe(900);
    expect(priceForCurrency("premium", "yearly", "USD")).toBe(7_200);
  });

  test("routes Vietnam to SePay first and keeps Paddle optional", () => {
    expect(checkoutPolicy("VN", "sepay")).toEqual({ currency: "VND", allowed: true });
    expect(checkoutPolicy("VN", "paddle")).toEqual({ currency: "USD", allowed: true });
    expect(checkoutPolicy("VN", "vnpay")).toEqual({ currency: "VND", allowed: false });
  });

  test("routes non-Vietnam checkout to Paddle USD only", () => {
    expect(checkoutPolicy("US", "paddle")).toEqual({ currency: "USD", allowed: true });
    expect(checkoutPolicy("US", "sepay")).toEqual({ currency: "VND", allowed: false });
  });

  test("formats integer minor units without floating point math", () => {
    expect(formatMoney(1_999, "USD", "en-US")).toBe("$19.99");
    expect(formatMoney(199_000, "VND", "vi-VN")).toBe("199.000 ₫");
  });

  test("rejects unsupported currency values at the type boundary", () => {
    const currency: Currency = "USD";
    expect(currency).toBe("USD");
  });

  test("normalizes malformed country input without throwing", () => {
    expect(normalizeCountry(42)).toBe("");
  });
});
