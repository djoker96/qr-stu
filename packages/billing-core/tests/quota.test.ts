import { test, expect, describe } from "bun:test";
import {
  allowsContentType,
  allowsExport,
  allowsPeriod,
  canCreateCampaign,
  canCreateDynamicQr,
  canCreateQr,
  canCreateWorkspace,
  canInviteMember,
  clampPeriod,
  hasFeature,
  scanUsageRatio,
  shouldCountScan,
} from "../src/quota/enforce.ts";
import { getLimits } from "../src/plans.ts";

const free = getLimits("free");
const pro = getLimits("pro");
const business = getLimits("business");
const ent = getLimits("enterprise");

describe("quota enforce", () => {
  test("Free không tạo được QR động (limit 0)", () => {
    expect(canCreateDynamicQr({ dynamicQrCount: 0, scanCount: 0 }, free)).toBe(false);
  });

  test("Pro chặn tạo Dynamic QR khi đạt limit (50)", () => {
    expect(canCreateDynamicQr({ dynamicQrCount: 49, scanCount: 0 }, pro)).toBe(true);
    expect(canCreateDynamicQr({ dynamicQrCount: 50, scanCount: 0 }, pro)).toBe(false);
  });

  test("enterprise unlimited QR", () => {
    expect(canCreateDynamicQr({ dynamicQrCount: 9_999, scanCount: 0 }, ent)).toBe(true);
  });

  test("tổng QR: Free 3, Pro 50, Business ∞", () => {
    expect(canCreateQr(2, free)).toBe(true);
    expect(canCreateQr(3, free)).toBe(false);
    expect(canCreateQr(49, pro)).toBe(true);
    expect(canCreateQr(50, pro)).toBe(false);
    expect(canCreateQr(100_000, business)).toBe(true);
  });

  test("workspace: Free 1, Pro 5, Business 10, Enterprise tuỳ chỉnh", () => {
    expect(canCreateWorkspace(0, free)).toBe(true);
    expect(canCreateWorkspace(1, free)).toBe(false);
    expect(canCreateWorkspace(4, pro)).toBe(true);
    expect(canCreateWorkspace(5, pro)).toBe(false);
    expect(canCreateWorkspace(9, business)).toBe(true);
    expect(canCreateWorkspace(10, business)).toBe(false);
    expect(canCreateWorkspace(999, ent)).toBe(true);
  });

  test("chiến dịch: Free 1, Pro 5, Business 20", () => {
    expect(canCreateCampaign(0, free)).toBe(true);
    expect(canCreateCampaign(1, free)).toBe(false);
    expect(canCreateCampaign(5, pro)).toBe(false);
    expect(canCreateCampaign(19, business)).toBe(true);
    expect(canCreateCampaign(20, business)).toBe(false);
  });

  test("thành viên: Free 1, Pro 5, Business 20", () => {
    expect(canInviteMember(1, free)).toBe(false);
    expect(canInviteMember(4, pro)).toBe(true);
    expect(canInviteMember(5, pro)).toBe(false);
    expect(canInviteMember(19, business)).toBe(true);
    expect(canInviteMember(20, business)).toBe(false);
    expect(canInviteMember(500, ent)).toBe(true);
  });

  test("scan vượt quota: không tính (nhưng redirect vẫn allow ở edge)", () => {
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 999 }, free)).toBe(true);
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 1_000 }, free)).toBe(false);
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 99_999 }, pro)).toBe(true);
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 100_000 }, pro)).toBe(false);
  });

  test("business + enterprise scan unlimited luôn tính", () => {
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 10_000_000 }, business)).toBe(true);
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 10_000_000 }, ent)).toBe(true);
  });

  test("usage ratio cảnh báo upsell", () => {
    expect(scanUsageRatio({ dynamicQrCount: 0, scanCount: 800 }, free)).toBeCloseTo(0.8);
    expect(scanUsageRatio({ dynamicQrCount: 0, scanCount: 5_000 }, free)).toBe(1);
    expect(scanUsageRatio({ dynamicQrCount: 0, scanCount: 1 }, ent)).toBe(0);
  });
});

describe("loại QR theo gói", () => {
  test("Free chỉ url / pdf / links", () => {
    for (const t of ["url", "pdf", "links"]) expect(allowsContentType(t, free)).toBe(true);
    for (const t of ["vcard", "gallery", "menu", "app", "coupon", "wifi", "social"]) {
      expect(allowsContentType(t, free)).toBe(false);
    }
  });

  test("Pro trở lên mở tất cả loại", () => {
    for (const limits of [pro, business, ent]) {
      for (const t of ["url", "vcard", "wifi", "social"]) {
        expect(allowsContentType(t, limits)).toBe(true);
      }
    }
  });
});

describe("xuất file theo gói", () => {
  test("Free chỉ png/jpeg @512", () => {
    expect(allowsExport("png", 512, free)).toBe(true);
    expect(allowsExport("jpeg", 512, free)).toBe(true);
    expect(allowsExport("png", 1024, free)).toBe(false);
    expect(allowsExport("svg", 512, free)).toBe(false);
    expect(allowsExport("eps", 4096, free)).toBe(false);
  });

  test("Pro trở lên: mọi định dạng, mọi size", () => {
    for (const limits of [pro, business, ent]) {
      expect(allowsExport("eps", 4096, limits)).toBe(true);
      expect(allowsExport("svg", 2048, limits)).toBe(true);
    }
  });
});

describe("khoảng ngày thống kê", () => {
  test("Free chỉ 7 ngày", () => {
    expect(allowsPeriod("7", free)).toBe(true);
    for (const p of ["1", "30", "all", "custom"] as const) {
      expect(allowsPeriod(p, free)).toBe(false);
    }
    expect(clampPeriod("all", free)).toBe("7");
    expect(clampPeriod("7", free)).toBe("7");
  });

  test("Pro trở lên: mọi khoảng, clamp giữ nguyên", () => {
    for (const limits of [pro, business, ent]) {
      for (const p of ["1", "7", "30", "all", "custom"] as const) {
        expect(allowsPeriod(p, limits)).toBe(true);
      }
      expect(clampPeriod("all", limits)).toBe("all");
    }
  });
});

describe("feature flag theo gói", () => {
  test("tạo hàng loạt / analytics nâng cao / xuất báo cáo: từ Pro", () => {
    for (const f of ["bulk_create", "analytics_advanced", "report_export"] as const) {
      expect(hasFeature(free, f)).toBe(false);
      expect(hasFeature(pro, f)).toBe(true);
      expect(hasFeature(business, f)).toBe(true);
      expect(hasFeature(ent, f)).toBe(true);
    }
  });

  test("thương hiệu/tên miền + tích hợp/API: chỉ Enterprise", () => {
    for (const f of ["custom_domain", "white_label", "integrations"] as const) {
      expect(hasFeature(free, f)).toBe(false);
      expect(hasFeature(pro, f)).toBe(false);
      expect(hasFeature(business, f)).toBe(false);
      expect(hasFeature(ent, f)).toBe(true);
    }
  });
});
