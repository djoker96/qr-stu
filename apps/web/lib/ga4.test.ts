import { expect, test } from "bun:test";
import { analyticsDomain, analyticsPage, analyticsReferrer, billingEvent } from "./ga4.ts";

const origins = ["https://qr-stu.com", "https://dashboard.qr-stu.com"] as const;

test("shares explicit consent only across the configured site and dashboard", () => {
  expect(analyticsDomain(...origins)).toBe("qr-stu.com");
  expect(analyticsDomain("https://site.qr.test", "https://dashboard.qr.test")).toBe("qr.test");
  expect(analyticsDomain("https://site.example.com", "https://unrelated.example.com")).toBeUndefined();
});

test("scrubs URLs, IDs and unsafe campaign values while retaining recognized acquisition source", () => {
  expect(analyticsPage("https://qr-stu.com/en/guides?token=secret&utm_source=chatgpt.com&utm_medium=referral#email")).toEqual({
    page_location: "https://qr-stu.com/en/guides", page_title: "/en/guides",
    campaign_source: "chatgpt.com", campaign_medium: "referral",
  });
  expect(analyticsPage("https://dashboard.qr-stu.com/workspaces/private-id/qr/another-id?next=https://private.test&email=test@example.com&utm_source=secret")).toEqual({
    page_location: "https://dashboard.qr-stu.com/workspaces/:workspace/qr/:qr", page_title: "/workspaces/:workspace/qr/:qr",
  });
  expect(analyticsReferrer("https://qr-stu.com/guides?token=secret", origins)).toBe("");
  expect(analyticsReferrer("https://chatgpt.com/c/private?token=secret", origins)).toBe("https://chatgpt.com/");
});

test("uses major currency units and GA4 item data from the validated order", () => {
  expect(billingEvent({ planTier: "pro", billingCycle: "monthly", amount: 1900, currency: "USD" })).toEqual({
    plan_tier: "pro", billing_cycle: "monthly", currency: "USD", value: 19,
    items: [{ item_id: "pro-monthly", price: 19, quantity: 1 }],
  });
  expect(billingEvent({ planTier: "pro", billingCycle: "monthly", amount: 149000, currency: "VND" })?.value).toBe(149000);
  expect(billingEvent({ planTier: "free", billingCycle: "monthly", amount: 100, currency: "USD" })).toBeUndefined();
});
