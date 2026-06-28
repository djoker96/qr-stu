import type { PlanLimits } from "../plans.ts";

export interface Usage {
  dynamicQrCount: number;
  scanCount: number;
}

const isUnlimited = (limit: number) => limit < 0;

// Chặn tạo Dynamic QR khi vượt limit (docs/04_decisions §1).
export function canCreateDynamicQr(usage: Usage, limits: PlanLimits): boolean {
  if (isUnlimited(limits.dynamicQrLimit)) return true;
  return usage.dynamicQrCount < limits.dynamicQrLimit;
}

// Scan vượt quota VẪN redirect (không hỏng QR đã in), nhưng KHÔNG tính analytics/quota.
// → redirect luôn allow; chỉ quyết định "có đếm scan này không".
export function shouldCountScan(usage: Usage, limits: PlanLimits): boolean {
  if (isUnlimited(limits.scanQuotaMonthly)) return true;
  return usage.scanCount < limits.scanQuotaMonthly;
}

// Tỉ lệ dùng quota để cảnh báo upsell (0..1, hoặc 0 nếu unlimited).
export function scanUsageRatio(usage: Usage, limits: PlanLimits): number {
  if (isUnlimited(limits.scanQuotaMonthly) || limits.scanQuotaMonthly === 0) return 0;
  return Math.min(1, usage.scanCount / limits.scanQuotaMonthly);
}

/**
 * Check if a plan tier has a specific feature enabled.
 * Features are defined in PlanLimits.features (e.g., "custom_domain", "white_label").
 */
export function hasFeature(limits: PlanLimits, feature: string): boolean {
  return limits.features?.[feature] === true;
}
