// Plan tiers — số chốt tại docs/04_decisions.md §1. Tiền = integer minor unit (đồng VND).
export type Tier = "free" | "pro" | "business" | "enterprise";
export type BillingCycle = "monthly" | "yearly";

export interface PlanLimits {
  priceMonthly: number; // đồng
  priceYearly: number; // đồng (= 10 tháng)
  dynamicQrLimit: number;
  scanQuotaMonthly: number;
  teamSeats: number;
  features: Record<string, boolean>;
}

// Enterprise = custom; -1 nghĩa "không giới hạn / theo hợp đồng".
export const PLANS: Record<Tier, PlanLimits> = {
  free: { priceMonthly: 0, priceYearly: 0, dynamicQrLimit: 3, scanQuotaMonthly: 1_000, teamSeats: 1, features: {} },
  pro: { priceMonthly: 199_000, priceYearly: 1_990_000, dynamicQrLimit: 50, scanQuotaMonthly: 50_000, teamSeats: 1, features: {} },
  business: { priceMonthly: 599_000, priceYearly: 5_990_000, dynamicQrLimit: 500, scanQuotaMonthly: 500_000, teamSeats: 10, features: { custom_domain: true, white_label: true, integrations: true } },
  enterprise: { priceMonthly: -1, priceYearly: -1, dynamicQrLimit: -1, scanQuotaMonthly: -1, teamSeats: -1, features: { custom_domain: true, white_label: true, integrations: true } },
};

export function getLimits(tier: Tier): PlanLimits {
  return PLANS[tier];
}

export function priceFor(tier: Tier, cycle: BillingCycle): number {
  const p = PLANS[tier];
  return cycle === "yearly" ? p.priceYearly : p.priceMonthly;
}

// Proration (docs/04_decisions §2): áp ngay + theo ngày.
// Credit phần chưa dùng của gói hiện tại (integer minor unit).
export function prorationCredit(
  currentTier: Tier,
  cycle: BillingCycle,
  daysLeft: number,
  periodDays: number,
): number {
  if (periodDays <= 0 || daysLeft <= 0) return 0;
  const price = priceFor(currentTier, cycle);
  if (price < 0) return 0; // enterprise custom
  const clampedDays = Math.min(daysLeft, periodDays);
  return Math.round((price * clampedDays) / periodDays);
}

// Nâng gói: phải trả ngay = giá gói mới - credit phần chưa dùng (không âm).
export function upgradeAmountDue(
  currentTier: Tier,
  newTier: Tier,
  cycle: BillingCycle,
  daysLeft: number,
  periodDays: number,
): number {
  const newPrice = priceFor(newTier, cycle);
  if (newPrice < 0) return 0; // enterprise: báo giá riêng
  const credit = prorationCredit(currentTier, cycle, daysLeft, periodDays);
  return Math.max(0, newPrice - credit);
}

// Helper: ngày kết thúc kỳ tiếp theo theo chu kỳ billing.
export function nextPeriodEnd(cycle: BillingCycle, now: Date): Date {
  const ms = cycle === "yearly" ? 365 * 86400000 : 30 * 86400000;
  return new Date(now.getTime() + ms);
}
