import {
  allowsValue,
  minTierWithFeature,
  type AnalyticsPeriod,
  type PlanFeatures,
  type PlanLimits,
} from "../plans.ts";

// Tính năng không có trong gói hiện tại → HTTP 402 ở tầng route.
export class PlanFeatureError extends Error {
  constructor(public feature: keyof PlanFeatures, public requiredTier: string | null) {
    super(
      requiredTier
        ? `tính năng "${feature}" cần gói ${requiredTier} trở lên`
        : `tính năng "${feature}" không khả dụng`,
    );
    this.name = "PlanFeatureError";
  }
}

export function assertFeature(limits: PlanLimits, feature: keyof PlanFeatures): void {
  if (limits.features?.[feature] !== true) {
    throw new PlanFeatureError(feature, minTierWithFeature(feature));
  }
}

export interface Usage {
  dynamicQrCount: number;
  scanCount: number;
  qrCount?: number;
  workspaceCount?: number;
  campaignCount?: number;
}

const isUnlimited = (limit: number) => limit < 0;

const withinLimit = (used: number, limit: number) => isUnlimited(limit) || used < limit;

// Chặn tạo Dynamic QR khi vượt limit (docs/04_decisions §1). limit = 0 → Free không tạo được QR động.
export function canCreateDynamicQr(usage: Usage, limits: PlanLimits): boolean {
  return withinLimit(usage.dynamicQrCount, limits.dynamicQrLimit);
}

// Tổng QR (tĩnh + động) của tài khoản.
export function canCreateQr(qrCount: number, limits: PlanLimits): boolean {
  return withinLimit(qrCount, limits.qrLimit);
}

export function canCreateWorkspace(workspaceCount: number, limits: PlanLimits): boolean {
  return withinLimit(workspaceCount, limits.maxWorkspaces);
}

export function canCreateCampaign(campaignCount: number, limits: PlanLimits): boolean {
  return withinLimit(campaignCount, limits.maxCampaigns);
}

export function canInviteMember(seatCount: number, limits: PlanLimits): boolean {
  return withinLimit(seatCount, limits.teamSeats);
}

// Scan vượt quota VẪN redirect (không hỏng QR đã in), nhưng KHÔNG tính analytics/quota.
// → redirect luôn allow; chỉ quyết định "có đếm scan này không".
export function shouldCountScan(usage: Usage, limits: PlanLimits): boolean {
  return withinLimit(usage.scanCount, limits.scanQuotaMonthly);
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
export function hasFeature(limits: PlanLimits, feature: keyof PlanFeatures): boolean {
  return limits.features?.[feature] === true;
}

// Loại nội dung QR (url / pdf / links / vcard / ...) có nằm trong gói không.
export function allowsContentType(contentType: string, limits: PlanLimits): boolean {
  return allowsValue(limits.qrContentTypes, contentType);
}

export function allowsExportFormat(format: string, limits: PlanLimits): boolean {
  return allowsValue(limits.exportFormats, format);
}

export function allowsExportSize(size: number, limits: PlanLimits): boolean {
  return isUnlimited(limits.exportMaxSize) || size <= limits.exportMaxSize;
}

export function allowsExport(format: string, size: number, limits: PlanLimits): boolean {
  return allowsExportFormat(format, limits) && allowsExportSize(size, limits);
}

export function allowsPeriod(period: AnalyticsPeriod, limits: PlanLimits): boolean {
  return allowsValue(limits.analyticsPeriods, period);
}

// Ép period về giá trị hợp lệ của gói (fallback = option đầu tiên được phép).
export function clampPeriod(period: AnalyticsPeriod, limits: PlanLimits): AnalyticsPeriod {
  if (allowsPeriod(period, limits)) return period;
  return limits.analyticsPeriods === "all" ? period : (limits.analyticsPeriods[0] ?? "7");
}
