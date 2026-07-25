// Copy bảng giá sinh từ PLANS — landing và billing panel dùng CHUNG hàm này để
// không bao giờ hiển thị hai bộ số khác nhau.
// Import từ "@qr/billing-core/plans" (không phải index) để client bundle không kéo @qr/db vào.
import { PLANS, type PlanLimits, type Tier } from "@qr/billing-core/plans";

export { PLANS, type PlanLimits, type Tier };
export const TIER_LIST: Tier[] = ["free", "pro", "business", "enterprise"];

export function formatVnd(v: number): string {
  if (v < 0) return "Liên hệ";
  if (v === 0) return "0đ";
  return v.toLocaleString("vi-VN") + "đ";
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

/** Bullet đầy đủ của một gói — dùng cho cả landing lẫn billing panel. */
export function planBullets(tier: Tier): string[] {
  const p = PLANS[tier];
  const custom = tier === "enterprise";
  const lines: string[] = [
    limitLine(p.maxWorkspaces, "workspace", custom ? "Workspace" : ""),
    unlimitedOr(p.qrLimit, "mã QR"),
    p.dynamicQrLimit === 0
      ? "Chỉ QR tĩnh (không có QR động)"
      : unlimitedOr(p.dynamicQrLimit, "QR động"),
    limitLine(p.maxCampaigns, "chiến dịch", custom ? "Chiến dịch" : ""),
    unlimitedOr(p.scanQuotaMonthly, "lượt quét/tháng"),
    limitLine(p.teamSeats, "thành viên", custom ? "Thành viên" : ""),
    p.qrContentTypes === "all" ? "Đủ 10 loại mã QR" : "3 loại QR: Trang web, PDF, Danh sách liên kết",
    p.exportFormats === "all"
      ? "Xuất mọi định dạng & kích thước"
      : `Xuất ${p.exportFormats.map((f) => f.toUpperCase()).join(" / ")} tối đa ${p.exportMaxSize}px`,
    p.analyticsPeriods === "all" ? "Thống kê mọi khoảng thời gian" : "Thống kê 7 ngày gần nhất",
  ];

  if (p.features.bulk_create) lines.push("Tạo hàng loạt từ CSV");
  if (p.features.analytics_advanced) lines.push("Realtime, quốc gia/thành phố, bản đồ quét");
  if (p.features.report_export) lines.push("Xuất báo cáo PDF / Excel / CSV");
  if (p.features.white_label) lines.push("Thương hiệu & tên miền riêng");
  if (p.features.integrations) lines.push("Tích hợp, API & webhook");
  if (tier === "enterprise") lines.push("SSO / SAML, SLA và hỗ trợ riêng");

  return lines;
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

export function planPricing(tier: Tier): PlanPricing {
  const p = PLANS[tier];
  const discount =
    p.priceMonthly > 0 && p.priceYearlyMonthly >= 0
      ? Math.round((1 - p.priceYearlyMonthly / p.priceMonthly) * 100)
      : 0;
  return {
    monthly: formatVnd(p.priceMonthly),
    yearlyMonthly: formatVnd(p.priceYearlyMonthly),
    yearlyTotal: formatVnd(p.priceYearly),
    discountPercent: discount,
  };
}

/** % giảm tối đa khi trả năm — dùng cho copy chung "rẻ hơn N%". */
export const MAX_YEARLY_DISCOUNT = Math.max(
  ...TIER_LIST.map((t) => planPricing(t).discountPercent),
);
