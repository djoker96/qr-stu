import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { validateCoupon, priceFor, type Tier, type BillingCycle } from "@qr/billing-core";
import { getCurrentUser } from "@/lib/auth-guard.ts";

export const runtime = "nodejs";

const VALID_TIERS: Tier[] = ["free", "pro", "business", "enterprise"];
const VALID_CYCLES: BillingCycle[] = ["monthly", "yearly"];

export async function GET(req: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const planTier = url.searchParams.get("planTier") as Tier | null;
  const billingCycle = url.searchParams.get("billingCycle") as BillingCycle | null;

  // Validate input
  if (
    !code ||
    !planTier || !VALID_TIERS.includes(planTier) ||
    !billingCycle || !VALID_CYCLES.includes(billingCycle)
  ) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  const baseAmount = priceFor(planTier, billingCycle);
  if (baseAmount <= 0) {
    return NextResponse.json({ error: "not_checkoutable" }, { status: 400 });
  }

  const result = await validateCoupon(getDb(), code, baseAmount, new Date());
  return NextResponse.json(result);
}