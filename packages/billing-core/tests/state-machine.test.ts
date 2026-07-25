import { test, expect, describe } from "bun:test";
import {
  canTransition,
  transition,
  InvalidTransitionError,
  GRACE_PERIOD_DAYS,
} from "../src/subscription/state-machine.ts";
import { getLimits, priceFor } from "../src/plans.ts";

describe("subscription state machine", () => {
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
    expect(f.qrLimit).toBe(3);
    expect(f.dynamicQrLimit).toBe(0); // Free không tạo được QR động
    expect(f.scanQuotaMonthly).toBe(1_000);
    expect(f.priceMonthly).toBe(0);
  });

  test("yearly price = 12 × giá tháng khi trả năm", () => {
    expect(priceFor("pro", "yearly")).toBe(159_000 * 12);
    expect(priceFor("business", "yearly")).toBe(239_000 * 12);
  });
});
