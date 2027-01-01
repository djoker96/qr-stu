// Gate hạn mức/tính năng theo gói cho API routes. Hạn mức tính theo TÀI KHOẢN
// (chủ workspace), xem packages/billing-core/src/quota/account.ts.
import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import {
  accountTier,
  accountPlan,
  getLimits,
  hasFeature,
  minTierWithFeature,
  ownerOfWorkspace,
  type AccountPlan,
  type PlanFeatures,
  type PlanLimits,
  type Tier,
} from "@qr/billing-core";
import type { TrialState } from "@/components/ProTrial";

export function trialState({ trial, endsAt }: AccountPlan, isOwner: boolean, verified: boolean): TrialState | null {
  if (trial === "active" || (isOwner && trial === "expired")) {
    return { status: trial, endsAt: endsAt?.getTime() ?? null };
  }
  if (isOwner && trial === "eligible" && process.env.PRO_TRIAL_ENABLED === "true") {
    return { status: verified ? "eligible" : "verify", endsAt: null };
  }
  return null;
}

export interface PlanContext {
  tier: Tier;
  trialActive?: boolean;
  limits: PlanLimits;
  ownerId: string | null;
}

export async function planForUser(userId: string): Promise<PlanContext> {
  const tier = await accountTier(getDb(), userId);
  return { tier, limits: getLimits(tier), ownerId: userId };
}

export async function planForWorkspace(workspaceId: string): Promise<PlanContext> {
  const ownerId = await ownerOfWorkspace(getDb(), workspaceId);
  if (!ownerId) return { tier: "free", limits: getLimits("free"), ownerId: null };
  const { tier, trial } = await accountPlan(getDb(), ownerId);
  return { tier, trialActive: trial === "active", limits: getLimits(tier), ownerId };
}

export function planRequiredResponse(feature: keyof PlanFeatures): NextResponse {
  return NextResponse.json(
    { error: "plan_feature_required", feature, requiredTier: minTierWithFeature(feature) },
    { status: 402 },
  );
}

export function quotaExceededResponse(resource: string, used: number, limit: number): NextResponse {
  return NextResponse.json(
    { error: "quota_exceeded", resource, used, limit },
    { status: 402 },
  );
}

// Trả về NextResponse 402 nếu gói không có feature, null nếu được phép.
export async function featureGate(
  workspaceId: string,
  feature: keyof PlanFeatures,
): Promise<NextResponse | null> {
  const { limits } = await planForWorkspace(workspaceId);
  return hasFeature(limits, feature) ? null : planRequiredResponse(feature);
}
