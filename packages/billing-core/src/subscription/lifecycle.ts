import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { eq, sql } from "drizzle-orm";
import { prorationCredit, priceFor, nextPeriodEnd, type Tier, type BillingCycle } from "../plans.ts";
import { prepareCheckout } from "../payment/checkout.ts";

export type PlanChangeResult =
  | {
      type: "payment_required";
      amountDue: number;
      creditApplied: number;
      originalAmount: number;
      session: Awaited<ReturnType<typeof prepareCheckout>>;
      couponCode?: string;
    }
  | {
      type: "scheduled";
      pendingTier: Tier;
      creditApplied: number;
      effectiveAt: Date;
    };

export type PlanChangePreview =
  | {
      type: "payment_required";
      amountDue: number;
      creditApplied: number;
      originalAmount: number;
    }
  | {
      type: "scheduled";
      pendingTier: Tier;
      creditApplied: number;
      effectiveAt: Date;
    };

export class SubscriptionNotActiveError extends Error {
  constructor() { super("Subscription not active"); this.name = "SubscriptionNotActiveError"; }
}
export class SamePlanError extends Error {
  constructor() { super("Same plan"); this.name = "SamePlanError"; }
}

function ensureActive(status: string): void {
  if (status !== "active") throw new SubscriptionNotActiveError();
}

export async function changePlan(
  db: Db,
  subscriptionId: string,
  newTier: Tier,
  newCycle: BillingCycle,
  now: Date,
  couponCode?: string,
): Promise<PlanChangeResult> {
  const preview = await previewPlanChange(db, subscriptionId, newTier, newCycle, now);
  if (preview.type === "scheduled") return preview;

  const sub = await db.query.subscriptions.findFirst({
    where: eq(schema.subscriptions.id, subscriptionId),
  });
  if (!sub) throw new Error("Subscription not found");

  const session = await prepareCheckout(db, {
    workspaceId: sub.workspaceId,
    planTier: newTier,
    billingCycle: newCycle,
    gateway: "vnpay",
    couponCode,
    subscriptionId,
    creditApplied: preview.creditApplied,
  }, now);
  return { ...preview, session, couponCode };
}

/**
 * Calculate a plan change without opening a payment session. The API uses
 * this to let the checkout route create exactly one session after the user
 * confirms country and gateway.
 */
export async function previewPlanChange(
  db: Db,
  subscriptionId: string,
  newTier: Tier,
  newCycle: BillingCycle,
  now: Date,
): Promise<PlanChangePreview> {
  const [sub] = await db
    .select()
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.id, subscriptionId))
    .limit(1);
  if (!sub) throw new Error("Subscription not found");
  ensureActive(sub.status);

  const sameTier = sub.planTier === newTier;
  const sameCycle = sub.billingCycle === newCycle;
  if (sameTier && sameCycle) throw new SamePlanError();

  const daysLeft = Math.max(0, Math.ceil((Number(sub.currentPeriodEnd) - Number(now)) / 86400000));
  const periodDays = sub.billingCycle === "yearly" ? 365 : 30;
  const credit = prorationCredit(sub.planTier, sub.billingCycle as any, daysLeft, periodDays);
  const newPrice = priceFor(newTier, newCycle);
  const amountDue = Math.max(0, newPrice - credit);

  if (amountDue > 0) {
    return { type: "payment_required", amountDue, creditApplied: credit, originalAmount: newPrice };
  }

  // Downgrade hoặc credit cover hết → defer bằng pendingTier/pendingCycle, không apply ngay
  const effectiveAt = sub.currentPeriodEnd ?? nextPeriodEnd(sub.billingCycle as BillingCycle, now);
  await db
    .update(schema.subscriptions)
    .set({
      pendingTier: newTier,
      pendingCycle: newCycle,
      updatedAt: now,
    })
    .where(eq(schema.subscriptions.id, subscriptionId));

  return { type: "scheduled", pendingTier: newTier, creditApplied: credit, effectiveAt };
}

export async function applyTierChange(
  db: Db,
  subscriptionId: string,
  newTier: Tier,
  newCycle: BillingCycle,
  credit: number,
  paymentId: string | null,
  now: Date,
) {
  const updateValues: Record<string, unknown> = {
    planTier: newTier,
    billingCycle: newCycle,
    currentPeriodEnd: nextPeriodEnd(newCycle, now),
    pendingTier: null,
    pendingCycle: null,
    updatedAt: now,
  };
  if (credit > 0) {
    updateValues.credit = sql`${schema.subscriptions.credit} + ${credit}`;
  }
  await db
    .update(schema.subscriptions)
    .set(updateValues)
    .where(eq(schema.subscriptions.id, subscriptionId));
}
