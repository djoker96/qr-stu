import { test, expect, describe } from "bun:test";
import {
  canTransition,
  transition,
  InvalidTransitionError,
  GRACE_PERIOD_DAYS,
  grantsAccess,
} from "../src/subscription/state-machine.ts";
import { getLimits, isTier, priceFor, yearlyDiscountPercent } from "../src/plans.ts";

describe("subscription state machine", () => {
  test("only renewable SePay periods get manual grace, never external trials", () => {
    const sub = { status: "active" as const, currentPeriodEnd: new Date(0), graceEndsAt: null,
      paymentProvider: "sepay", cancelAtPeriodEnd: false };
    const day = 86_400_000;
    expect(grantsAccess(sub, new Date(3 * day - 1))).toBe(true);
    expect(grantsAccess(sub, new Date(3 * day))).toBe(false);
    expect(grantsAccess({ ...sub, cancelAtPeriodEnd: true }, new Date(0))).toBe(false);
    expect(grantsAccess({ ...sub, status: "trialing" }, new Date(0))).toBe(false);
    expect(grantsAccess({ ...sub, paymentProvider: "paddle" }, new Date(0))).toBe(false);
  });

  test("allows valid transition active -> past_due", () => {
    expect(transition("active", "past_due")).toBe("past_due");
  });

  test("allows past_due -> grace -> active recovery", () => {
    expect(canTransition("past_due", "grace")).toBe(true);
    expect(canTransition("grace", "active")).toBe(true);
  });

  test("rejects illegal jump expired -> active", () => {
    expect(() => transition("expired", "active")).toThrow(InvalidTransitionError);
  });

  test("expired is terminal", () => {
    expect(canTransition("expired", "cancelled")).toBe(false);
  });

  test("grace period is 3 days", () => {
    expect(GRACE_PERIOD_DAYS).toBe(3);
  });
});

describe("plans", () => {
  test("free tier limits", () => {
    const f = getLimits("free");
    expect(f.qrLimit).toBe(3); // không phân biệt QR tĩnh/động
    expect(f.scanQuotaMonthly).toBe(1_000);
    expect(f.priceMonthly).toBe(0);
  });

  test("yearly price = 12 × giá tháng khi trả năm", () => {
    expect(priceFor("pro", "yearly")).toBe(99_000 * 12);
    expect(priceFor("premium", "yearly")).toBe(159_000 * 12);
  });

  test("Premium thay thế hoàn toàn mã Business", () => {
    expect(isTier("premium")).toBe(true);
    expect(isTier("business")).toBe(false);
    expect(yearlyDiscountPercent("pro")).toBe(34);
    expect(yearlyDiscountPercent("premium")).toBe(31);
  });
});
