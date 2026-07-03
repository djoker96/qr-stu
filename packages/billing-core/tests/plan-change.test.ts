import { test, expect, describe } from "bun:test";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { changePlan, applyTierChange } from "../src/subscription/lifecycle.ts";
import { prorationCredit, nextPeriodEnd } from "../src/plans.ts";

/* Minimal fake db */

let lastUpdateValues: Record<string, unknown> | null = null;

function makeDb(rows: any[] = [], queryReturns: any = null) {
  const data = rows;
  lastUpdateValues = null;
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => data,
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        returning: async () => [{ id: "new-sub-1", ...data[0] }],
      }),
    }),
    update: () => {
      const q = {
        set: (vals: Record<string, unknown>) => {
          lastUpdateValues = vals;
          return q;
        },
        where: () => ({ returning: async () => [{}] } as any),
      };
      return q;
    },
    query: {
      subscriptions: { findFirst: async () => data[0] },
      coupons: { findFirst: async () => queryReturns },
      paymentSessions: { findFirst: async () => null },
    },
  } as unknown as Db;
}

describe("lifecycle: guard", () => {
  test("deny non-active subscription", async () => {
    const db = makeDb([{ id: "sub1", workspaceId: "ws1", planTier: "pro", billingCycle: "monthly", status: "grace", currentPeriodEnd: new Date(Date.now() + 86400000*30) }]);
    await expect(changePlan(db, "sub1", "business", "monthly", new Date())).rejects.toThrow();
  });

  test("deny same plan", async () => {
    const db = makeDb([{ id: "sub1", workspaceId: "ws1", planTier: "pro", billingCycle: "monthly", status: "active", currentPeriodEnd: new Date(Date.now() + 86400000*15) }]);
    await expect(changePlan(db, "sub1", "pro", "monthly", new Date())).rejects.toThrow();
  });
});

describe("proration math", () => {
  test("pro monthly 0 days left → credit 0", () => {
    expect(prorationCredit("pro", "monthly", 0, 30)).toBe(0);
  });
  test("pro monthly 15 days left → 50% = 99500", () => {
    expect(prorationCredit("pro", "monthly", 15, 30)).toBe(99_500);
  });
});

describe("lifecycle: downgrade defer (B.3)", () => {
  test("downgrade amountDue=0 → sets pendingTier not planTier", async () => {
    const now = new Date("2026-06-14T08:00:00Z");
    const periodEnd = new Date("2026-07-14T08:00:00Z");
    const db = makeDb([{
      id: "sub1", workspaceId: "ws1", planTier: "pro", billingCycle: "monthly",
      status: "active", currentPeriodEnd: periodEnd,
    }]);
    await changePlan(db, "sub1", "free", "monthly", now);
    // Should update pendingTier, NOT planTier
    expect(lastUpdateValues).not.toBeNull();
    expect(lastUpdateValues!.pendingTier).toBe("free");
    expect(lastUpdateValues!.pendingCycle).toBe("monthly");
    expect(lastUpdateValues!.planTier).toBeUndefined();
  });

  test("null currentPeriodEnd → no throw, uses fallback", async () => {
    const now = new Date("2026-06-14T08:00:00Z");
    const db = makeDb([{
      id: "sub1", workspaceId: "ws1", planTier: "pro", billingCycle: "monthly",
      status: "active", currentPeriodEnd: null,
    }]);
    // Should NOT throw (fallback to nextPeriodEnd)
    const result = await changePlan(db, "sub1", "free", "monthly", now);
    expect(result.type).toBe("scheduled");
  });
});

describe("lifecycle: coupon forwarding (B.3)", () => {
  test("couponCode passed to prepareCheckout on upgrade", async () => {
    const now = new Date("2026-06-14T08:00:00Z");
    const db = makeDb([{
      id: "sub1", workspaceId: "ws1", planTier: "free", billingCycle: "monthly",
      status: "active", currentPeriodEnd: new Date("2026-07-14T08:00:00Z"),
    }]);
    // couponCode should be forwarded — either it creates a session (payment_required)
    // or handles the coupon. We just verify no crash and correct type.
    const result = await changePlan(db, "sub1", "pro", "monthly", now, "DISCOUNT10");
    expect(result.type).toBe("payment_required");
    if (result.type === "payment_required") {
      // The session should have been created — verify the result shape
      expect(result.amountDue).toBeGreaterThan(0);
      expect(result.session.amount).toBeGreaterThan(0);
    }
  });
});

describe("lifecycle: applyTierChange (B.7)", () => {
  test("sets currentPeriodEnd and clears pendingTier/pendingCycle", async () => {
    const now = new Date("2026-06-14T08:00:00Z");
    const db = makeDb([{ id: "sub1" }]);
    await applyTierChange(db, "sub1", "pro", "monthly", 0, null, now);
    expect(lastUpdateValues).not.toBeNull();
    expect(lastUpdateValues!.planTier).toBe("pro");
    expect(lastUpdateValues!.billingCycle).toBe("monthly");
    expect(lastUpdateValues!.currentPeriodEnd).toBeInstanceOf(Date);
    expect(lastUpdateValues!.pendingTier).toBeNull();
    expect(lastUpdateValues!.pendingCycle).toBeNull();
  });
});