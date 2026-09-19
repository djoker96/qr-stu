import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership, MembershipError } from "@/lib/workspace-guard";
import { previewPlanChange, priceForCurrency, type Tier, type BillingCycle } from "@qr/billing-core";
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
    let subs = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.workspaceId, workspaceId),
    });

    // Free user chưa có subscription row → tạo mới
    if (!subs) {
      const now = new Date();
      const periodEnd = new Date(now.getTime() + 30 * 86400000);
      [subs] = await db
        .insert(schema.subscriptions)
        .values({
          workspaceId,
          planTier: "free",
          billingCycle: "monthly",
          status: "active",
          currentPeriodEnd: periodEnd,
        })
        .returning();
      if (!subs) return NextResponse.json({ error: "subscription_create_failed" }, { status: 500 });
    }

    const result = await previewPlanChange(
      db,
      subs.id,
      planTier as Tier,
      billingCycle as BillingCycle,
      new Date(),
    );
    if (result.type === "payment_required") {
      const country = normalizeBillingCountry(user.country);
      if (!isBillingCountryCode(country)) {
        return NextResponse.json({ ...result, currency: null });
      }
      if (country !== "VN") {
        const amount = priceForCurrency(planTier as Tier, billingCycle as BillingCycle, "USD");
        return NextResponse.json({
          ...result,
          amountDue: amount,
          originalAmount: amount,
          creditApplied: 0,
          currency: "USD",
        });
      }
      return NextResponse.json({ ...result, currency: "VND" });
    }
    return NextResponse.json(result);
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
