import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-guard";
import { requireMembership } from "@/lib/workspace-guard";
import { changePlan } from "@qr/billing-core";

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
    // free = no payment, enterprise = custom pricing — both handled outside this flow
    const allowedTiers = ["pro", "business"];
    const allowedCycles = ["monthly", "yearly"];
    if (!allowedTiers.includes(planTier) || !allowedCycles.includes(billingCycle)) {
      return NextResponse.json({ error: "invalid planTier or billingCycle" }, { status: 400 });
    }

    const db = (await import("@qr/db")).getDb() as any;
    const { eq } = await import("drizzle-orm");
    const { schema } = await import("@qr/db");
    const subs = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.workspaceId, workspaceId),
    });
    if (!subs) return NextResponse.json({ error: "subscription_not_found" }, { status: 404 });

    const result = await changePlan(db, subs.id, planTier as any, billingCycle as any, new Date());
    return NextResponse.json(result);
  } catch (err: any) {
    if (err.message === "Subscription not active") return NextResponse.json({ error: "subscription_not_active" }, { status: 400 });
    if (err.message === "Same plan") return NextResponse.json({ error: "same_plan" }, { status: 400 });
    console.error("/change-plan error", err);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}