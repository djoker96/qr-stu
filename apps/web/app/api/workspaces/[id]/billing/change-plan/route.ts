import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership, MembershipError } from "@/lib/workspace-guard";
import {
  getGateway,
  lapsedForCheckout,
  previewPlanChange,
  quoteCheckout,
  tierRank,
  type Tier,
  type BillingCycle,
  type Currency,
} from "@qr/billing-core";
import { isBillingCountryCode, normalizeBillingCountry } from "@/lib/billing-country";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { id: workspaceId } = await params;
    await requireMembership(user.id, workspaceId, "billing:write");

    const body = (await request.json()) as { planTier?: string; billingCycle?: string };
    const planTier = body.planTier;
    const billingCycle = body.billingCycle;
    if (!planTier || !billingCycle) {
      return NextResponse.json({ error: "planTier and billingCycle required" }, { status: 400 });
    }

    // Cho phép free (downgrade/cancel), pro, premium. Enterprise = custom pricing (xử lý ở UI).
    const allowedTiers: string[] = ["free", "pro", "premium"];
    const allowedCycles = ["monthly", "yearly"];
    if (!allowedTiers.includes(planTier) || !allowedCycles.includes(billingCycle)) {
      return NextResponse.json({ error: "invalid planTier or billingCycle" }, { status: 400 });
    }

    const db = getDb();
    const stored = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.workspaceId, workspaceId),
    });
    const storedSubscription = stored && !lapsedForCheckout(stored, new Date()) ? stored : undefined;
    const subs = storedSubscription ?? {
      id: "",
      workspaceId,
      planTier: "free" as const,
      billingCycle: "monthly",
      currency: "VND" as const,
      status: "active" as const,
      currentPeriodEnd: null,
      paymentProvider: null,
      providerSubscriptionId: null,
    };
    if (storedSubscription && subs.status !== "active") {
      return NextResponse.json({ error: "subscription_not_active" }, { status: 400 });
    }

    const targetTier = planTier as Tier;
    const targetCycle = billingCycle as BillingCycle;
    if (subs.billingCycle === "yearly" && targetCycle === "monthly") {
      return NextResponse.json({ error: "cycle_change_not_supported" }, { status: 400 });
    }

    // Keep existing end-of-period behavior for tier downgrades.
    if (tierRank(targetTier) < tierRank(subs.planTier)) {
      return NextResponse.json(await previewPlanChange(db, subs.id, targetTier, targetCycle, new Date()));
    }

    const country = normalizeBillingCountry(user.country);
    const currency: Currency | null = !isBillingCountryCode(country) ? null : country === "VN" ? "VND" : "USD";
    if (!currency) {
      return NextResponse.json({
        type: "payment_required",
        operation: subs.planTier === targetTier && subs.billingCycle === targetCycle ? "renewal" : "change",
        tier: targetTier,
        billingCycle: targetCycle,
        currency: null,
      });
    }
    const gateway = country === "VN" ? "sepay" : "paddle";
    if (subs.paymentProvider && subs.paymentProvider !== gateway && subs.planTier !== "free") {
      return NextResponse.json({ error: "gateway_change_not_supported" }, { status: 400 });
    }

    const quote = quoteCheckout({
      now: new Date(),
      currency,
      targetTier,
      targetCycle,
      current: {
        tier: subs.planTier,
        cycle: subs.billingCycle === "yearly" ? "yearly" : "monthly",
        currency: subs.currency,
        periodEnd: subs.currentPeriodEnd,
      },
    });
    if (gateway === "paddle" && quote.operation === "change" && subs.providerSubscriptionId) {
      const adapter = getGateway("paddle");
      const providerQuote = await adapter.previewSubscriptionChange?.(subs.providerSubscriptionId, targetTier, targetCycle);
      if (!providerQuote) return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
      return NextResponse.json({
        type: "payment_required",
        ...quote,
        originalAmount: quote.originalAmount,
        amountDue: providerQuote.amount,
        creditApplied: Math.max(0, quote.originalAmount - providerQuote.amount),
        taxAmount: providerQuote.tax,
        totalAmount: providerQuote.total,
        periodEnd: providerQuote.nextBilledAt ?? quote.periodEnd,
      });
    }
    return NextResponse.json({ type: "payment_required", ...quote, totalAmount: quote.amountDue, taxAmount: 0 });
  } catch (err) {
    if (err instanceof MembershipError) {
      const status = err.reason === "not_member" ? 403 : 403;
      return NextResponse.json({ error: err.reason }, { status });
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "Subscription not active") return NextResponse.json({ error: "subscription_not_active" }, { status: 400 });
    if (msg === "Same plan") return NextResponse.json({ error: "same_plan" }, { status: 400 });
    console.error("/change-plan error", err);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
