import { test, expect, describe } from "bun:test";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { changePlan, applyTierChange } from "../src/subscription/lifecycle.ts";
import { prorationCredit } from "../src/plans.ts";

/* Minimal fake db */

function makeDb(rows: any[] = []) {
  const data = rows;
  return {
    select: async () => data,
    update: async () => ({ returning: async () => [{}] } as any),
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