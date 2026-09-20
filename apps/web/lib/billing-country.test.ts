import { describe, expect, test } from "bun:test";
import {
  BILLING_COUNTRY_CODES,
  billingCountryOptions,
  isBillingCountryCode,
  normalizeBillingCountry,
} from "./billing-country";

describe("billing country", () => {
  test("normalizes supported ISO country codes", () => {
    expect(normalizeBillingCountry(" vn ")).toBe("VN");
    expect(isBillingCountryCode("vn")).toBe(true);
    expect(isBillingCountryCode("ZZ")).toBe(false);
  });

  test("provides localized full country names for the settings selector", () => {
    const vietnam = billingCountryOptions("en").find(({ code }) => code === "VN");

    expect(BILLING_COUNTRY_CODES.length).toBeGreaterThan(200);
    expect(vietnam).toEqual({ code: "VN", name: "Vietnam" });
  });
});
