// Plan tiers — tiền = integer minor unit (VND đồng hoặc USD cent).
export type Tier = "free" | "pro" | "premium" | "enterprise";
export type BillingCycle = "monthly" | "yearly";
export type Currency = "VND" | "USD";

// Khoảng ngày cho dashboard/analytics — khớp DashboardHeader periods.
export type AnalyticsPeriod = "1" | "7" | "30" | "all" | "custom";

// "all" = mọi giá trị đều được phép (khỏi liệt kê từng cái).
export type Allowlist<T extends string> = readonly T[] | "all";

export interface PlanFeatures {
  bulk_create: boolean;
  custom_domain: boolean;
  white_label: boolean;
  integrations: boolean;
  analytics_advanced: boolean; // realtime + quốc gia/thành phố + bản đồ
  report_export: boolean;
}

export interface PlanLimits {
  name: string;
  blurb: string;
  cta: string;
  popular?: boolean;
  comingSoon?: boolean;
  priceMonthly: number; // đồng, trả theo tháng
  priceYearlyMonthly: number; // đồng/tháng khi trả cả năm (dùng để hiển thị)
  priceYearly: number; // đồng, trả một lần cho 12 tháng
  priceUsdMonthly: number; // cent USD, trả theo tháng
  priceUsdYearlyMonthly: number; // cent USD/tháng khi trả cả năm
  priceUsdYearly: number; // cent USD, trả một lần cho 12 tháng
  maxWorkspaces: number;
  qrLimit: number; // tổng QR, không phân biệt tĩnh/động
  maxCampaigns: number;
  scanQuotaMonthly: number;
  teamSeats: number;
  qrContentTypes: Allowlist<string>;
  exportFormats: Allowlist<string>;
  exportMaxSize: number; // px; -1 = mọi size
  analyticsPeriods: Allowlist<AnalyticsPeriod>;
  features: PlanFeatures;
}

const NO_FEATURES: PlanFeatures = {
  bulk_create: false,
  custom_domain: false,
  white_label: false,
  integrations: false,
  analytics_advanced: false,
  report_export: false,
};

// Enterprise = custom; -1 nghĩa "không giới hạn / theo hợp đồng".
export const PLANS: Record<Tier, PlanLimits> = {
  free: {
    name: "Free",
    blurb: "Đủ để thử một chiến dịch nhỏ.",
    cta: "Bắt đầu miễn phí",
    priceMonthly: 0,
    priceYearlyMonthly: 0,
    priceYearly: 0,
    priceUsdMonthly: 0,
    priceUsdYearlyMonthly: 0,
    priceUsdYearly: 0,
    maxWorkspaces: 1,
    qrLimit: 3,
    maxCampaigns: 1,
    scanQuotaMonthly: 1_000,
    teamSeats: 1,
    qrContentTypes: ["url", "pdf", "links"],
    exportFormats: ["png", "jpeg"],
    exportMaxSize: 512,
    analyticsPeriods: ["7"],
    features: { ...NO_FEATURES },
  },
  pro: {
    name: "Pro",
    blurb: "Cho người làm marketing một mình.",
    cta: "Dùng thử Pro",
    popular: true,
    priceMonthly: 149_000,
    priceYearlyMonthly: 99_000,
    priceYearly: 99_000 * 12,
    priceUsdMonthly: 600,
    priceUsdYearlyMonthly: 400,
    priceUsdYearly: 4_800,
    maxWorkspaces: 5,
    qrLimit: 50,
    maxCampaigns: 5,
    scanQuotaMonthly: 100_000,
    teamSeats: 5,
    qrContentTypes: "all",
    exportFormats: "all",
    exportMaxSize: -1,
    analyticsPeriods: "all",
    features: { ...NO_FEATURES, bulk_create: true, analytics_advanced: true, report_export: true },
  },
  premium: {
    name: "Premium",
    blurb: "Cho đội có nhiều khách hàng.",
    cta: "Chọn Premium",
    priceMonthly: 229_000,
    priceYearlyMonthly: 159_000,
    priceYearly: 159_000 * 12,
    priceUsdMonthly: 900,
    priceUsdYearlyMonthly: 600,
    priceUsdYearly: 7_200,
    maxWorkspaces: 10,
    qrLimit: -1,
    maxCampaigns: 20,
    scanQuotaMonthly: -1,
    teamSeats: 20,
    qrContentTypes: "all",
    exportFormats: "all",
    exportMaxSize: -1,
    analyticsPeriods: "all",
    features: { ...NO_FEATURES, bulk_create: true, analytics_advanced: true, report_export: true },
  },
  enterprise: {
    name: "Enterprise",
    blurb: "SLA, SSO và triển khai riêng.",
    cta: "Liên hệ kinh doanh",
    comingSoon: true,
    priceMonthly: -1,
    priceYearlyMonthly: -1,
    priceYearly: -1,
    priceUsdMonthly: -1,
    priceUsdYearlyMonthly: -1,
    priceUsdYearly: -1,
    maxWorkspaces: -1,
    qrLimit: -1,
    maxCampaigns: -1,
    scanQuotaMonthly: -1,
    teamSeats: -1,
    qrContentTypes: "all",
    exportFormats: "all",
    exportMaxSize: -1,
    analyticsPeriods: "all",
    features: {
      bulk_create: true,
      custom_domain: true,
      white_label: true,
      integrations: true,
      analytics_advanced: true,
      report_export: true,
    },
  },
};

export const TIERS = Object.keys(PLANS) as Tier[];

// Thứ tự nâng gói — dùng để so sánh tier (accountTier lấy max, UI phân biệt nâng/hạ).
const TIER_RANK: Record<Tier, number> = { free: 0, pro: 1, premium: 2, enterprise: 3 };

export function tierRank(tier: Tier): number {
  return TIER_RANK[tier];
}

export function isTier(v: unknown): v is Tier {
  return typeof v === "string" && v in PLANS;
}

export function getLimits(tier: Tier): PlanLimits {
  return PLANS[tier];
}

export function priceFor(tier: Tier, cycle: BillingCycle): number {
  const p = PLANS[tier];
  return cycle === "yearly" ? p.priceYearly : p.priceMonthly;
}

// % tiết kiệm khi trả năm thay vì trả tháng (làm tròn, 0 nếu không áp dụng).
export function yearlyDiscountPercent(tier: Tier): number {
  const p = PLANS[tier];
  if (p.priceMonthly <= 0 || p.priceYearlyMonthly < 0) return 0;
  return Math.round((1 - p.priceYearlyMonthly / p.priceMonthly) * 100);
}

// Tier thấp nhất mở khoá được một feature — dùng cho copy "Nâng lên {tier} để dùng".
export function minTierWithFeature(feature: keyof PlanFeatures): Tier | null {
  return TIERS.find((t) => PLANS[t].features[feature]) ?? null;
}

// Tier thấp nhất cho phép một loại nội dung QR.
export function minTierWithContentType(type: string): Tier | null {
  return TIERS.find((t) => allowsValue(PLANS[t].qrContentTypes, type)) ?? null;
}

export function allowsValue<T extends string>(list: Allowlist<T>, value: T): boolean {
  return list === "all" || list.includes(value);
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
