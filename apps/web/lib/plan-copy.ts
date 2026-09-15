// Copy bảng giá sinh từ PLANS — landing và billing panel dùng CHUNG hàm này để
// không bao giờ hiển thị hai bộ số khác nhau.
// Import từ "@qr/billing-core/plans" (không phải index) để client bundle không kéo @qr/db vào.
import { PLANS, type PlanLimits, type Tier, type Currency } from "@qr/billing-core/plans";

export { PLANS, type PlanLimits, type Tier, type Currency };
export const TIER_LIST: Tier[] = ["free", "pro", "premium", "enterprise"];

export function formatVnd(v: number, locale = "vi-VN"): string {
  if (v < 0) return locale.toLowerCase().startsWith("vi") ? "Liên hệ" : "Contact us";
  if (v === 0) return locale.toLowerCase().startsWith("vi") ? "0đ" : new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(0);
  if (locale.toLowerCase().startsWith("vi")) return v.toLocaleString("vi-VN") + "đ";
  return new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(v);
}

export function formatUsd(cents: number, locale = "en-US"): string {
  if (cents < 0) return locale.toLowerCase().startsWith("vi") ? "Liên hệ" : "Contact us";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** "50 QR động" · "Số QR động tuỳ chỉnh" · "Không giới hạn QR động" */
function limitLine(n: number, unit: string, customLabel: string, unlimited = "Không giới hạn"): string {
  if (n < 0) return customLabel ? `${customLabel} tuỳ chỉnh` : `${unlimited} ${unit}`;
  return `${n.toLocaleString("vi-VN")} ${unit}`;
}

function unlimitedOr(n: number, unit: string, custom?: string): string {
  if (n < 0) return custom ?? `Không giới hạn ${unit}`;
  return `${n.toLocaleString("vi-VN")} ${unit}`;
}

export type PlanBulletId =
  | "workspaces"
  | "qr"
  | "campaigns"
  | "scans"
  | "seats"
  | "content_types"
  | "exports"
  | "analytics"
  | "bulk_create"
  | "analytics_advanced"
  | "report_export"
  | "white_label"
  | "integrations"
  | "enterprise_support";

export interface PlanBullet {
  id: PlanBulletId;
  text: string;
}

export type PlanTranslator = (key: string, values?: Record<string, string | number>) => string;

/** Translate the stable bullet ID without translating user-entered plan data. */
export function localizedPlanBullet(tier: Tier, id: PlanBulletId, t: PlanTranslator): string {
  const p = PLANS[tier];
  switch (id) {
    case "workspaces":
      return p.maxWorkspaces < 0 ? t("planBullet.workspacesUnlimited") : t("planBullet.workspaces", { count: p.maxWorkspaces });
    case "qr":
      return p.qrLimit < 0 ? t("planBullet.qrUnlimited") : t("planBullet.qr", { count: p.qrLimit });
    case "campaigns":
      return p.maxCampaigns < 0 ? t("planBullet.campaignsUnlimited") : t("planBullet.campaigns", { count: p.maxCampaigns });
    case "scans":
      return p.scanQuotaMonthly < 0 ? t("planBullet.scansUnlimited") : t("planBullet.scans", { count: p.scanQuotaMonthly });
    case "seats":
      return p.teamSeats < 0 ? t("planBullet.seatsUnlimited") : t("planBullet.seats", { count: p.teamSeats });
    case "content_types":
      return p.qrContentTypes === "all" ? t("planBullet.allContentTypes") : t("planBullet.freeContentTypes");
    case "exports":
      return p.exportFormats === "all"
        ? t("planBullet.allExports")
        : t("planBullet.limitedExports", { formats: p.exportFormats.map((format) => format.toUpperCase()).join(" / "), size: p.exportMaxSize });
    case "analytics":
      return p.analyticsPeriods === "all" ? t("planBullet.allAnalytics") : t("planBullet.recentAnalytics");
    case "bulk_create":
      return t("planBullet.bulkCreate");
    case "analytics_advanced":
      return t("analyticsAdvancedShort");
    case "report_export":
      return t("planBullet.reportExport");
    case "white_label":
      return t("planBullet.whiteLabel");
    case "integrations":
      return t("planBullet.integrations");
    case "enterprise_support":
      return t("planBullet.enterpriseSupport");
  }
}

/** Bullet đầy đủ của một gói — dùng cho cả landing lẫn billing panel. */
export function planBulletEntries(tier: Tier): PlanBullet[] {
  const p = PLANS[tier];
  const custom = tier === "enterprise";
  const lines: PlanBullet[] = [
    { id: "workspaces", text: limitLine(p.maxWorkspaces, "workspace", custom ? "Workspace" : "") },
    { id: "qr", text: unlimitedOr(p.qrLimit, "mã QR (tĩnh hoặc động)") },
    { id: "campaigns", text: limitLine(p.maxCampaigns, "chiến dịch", custom ? "Chiến dịch" : "") },
    { id: "scans", text: unlimitedOr(p.scanQuotaMonthly, "lượt quét/tháng") },
    { id: "seats", text: limitLine(p.teamSeats, "thành viên", custom ? "Thành viên" : "") },
    {
      id: "content_types",
      text: p.qrContentTypes === "all" ? "Đủ 11 loại mã QR" : "3 loại QR: Trang web, PDF, Danh sách liên kết",
    },
    {
      id: "exports",
      text: p.exportFormats === "all"
        ? "Xuất mọi định dạng & kích thước"
        : `Xuất ${p.exportFormats.map((f) => f.toUpperCase()).join(" / ")} tối đa ${p.exportMaxSize}px`,
    },
    { id: "analytics", text: p.analyticsPeriods === "all" ? "Thống kê mọi khoảng thời gian" : "Thống kê 7 ngày gần nhất" },
  ];

  if (p.features.bulk_create) lines.push({ id: "bulk_create", text: "Tạo hàng loạt từ CSV" });
  if (p.features.analytics_advanced) lines.push({ id: "analytics_advanced", text: "Realtime, quốc gia/thành phố, bản đồ quét" });
  if (p.features.report_export) lines.push({ id: "report_export", text: "Xuất báo cáo PDF / Excel / CSV" });
  if (p.features.white_label) lines.push({ id: "white_label", text: "Thương hiệu & tên miền riêng" });
  if (p.features.integrations) lines.push({ id: "integrations", text: "Tích hợp, API & webhook" });
  if (tier === "enterprise") lines.push({ id: "enterprise_support", text: "SSO / SAML, SLA và hỗ trợ riêng" });

  return lines;
}

export function planBullets(tier: Tier): string[] {
  return planBulletEntries(tier).map(({ text }) => text);
}

/** Bullet rút gọn cho card hẹp (billing panel). */
export function planBulletsShort(tier: Tier): string[] {
  return planBullets(tier).slice(0, 5);
}

export interface PlanPricing {
  monthly: string;
  yearlyMonthly: string;
  yearlyTotal: string;
  discountPercent: number;
}

export function planPricingForCurrency(
  tier: Tier,
  currency: Currency,
  locale = currency === "USD" ? "en-US" : "vi-VN",
): PlanPricing {
  const p = PLANS[tier];
  const usd = currency === "USD";
  const monthly = usd ? p.priceUsdMonthly : p.priceMonthly;
  const yearlyMonthly = usd ? p.priceUsdYearlyMonthly : p.priceYearlyMonthly;
  const yearlyTotal = usd ? p.priceUsdYearly : p.priceYearly;
  const formatter = usd ? formatUsd : formatVnd;
  const discount = monthly > 0 && yearlyMonthly >= 0
    ? Math.round((1 - yearlyMonthly / monthly) * 100)
    : 0;
  return {
    monthly: formatter(monthly, locale),
    yearlyMonthly: formatter(yearlyMonthly, locale),
    yearlyTotal: formatter(yearlyTotal, locale),
    discountPercent: discount,
  };
}

export function planPricing(tier: Tier, locale = "vi-VN"): PlanPricing {
  const p = PLANS[tier];
  const discount =
    p.priceMonthly > 0 && p.priceYearlyMonthly >= 0
      ? Math.round((1 - p.priceYearlyMonthly / p.priceMonthly) * 100)
      : 0;
  return {
    monthly: formatVnd(p.priceMonthly, locale),
    yearlyMonthly: formatVnd(p.priceYearlyMonthly, locale),
    yearlyTotal: formatVnd(p.priceYearly, locale),
    discountPercent: discount,
  };
}

/** % giảm tối đa khi trả năm — dùng cho copy chung "rẻ hơn N%". */
export const MAX_YEARLY_DISCOUNT = Math.max(
  ...TIER_LIST.map((t) => planPricing(t).discountPercent),
);
