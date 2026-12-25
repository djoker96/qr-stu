import { periodOf, type AccountPlan } from "@qr/billing-core";

export function artAllowance(plan: Pick<AccountPlan, "tier" | "trial">, now: Date, enterpriseLimit = 50) {
  if (plan.tier === "free" || plan.trial === "active") return { period: "lifetime", limit: 3 };
  return { period: periodOf(now), limit: plan.tier === "pro" ? 20 : plan.tier === "premium" ? 50 : enterpriseLimit };
}
