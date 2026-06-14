import { test, expect, describe } from "bun:test";
import { canCreateDynamicQr, shouldCountScan, scanUsageRatio } from "../src/quota/enforce.ts";
import { getLimits } from "../src/plans.ts";

const free = getLimits("free");
const ent = getLimits("enterprise");

describe("quota enforce", () => {
  test("chặn tạo Dynamic QR khi đạt limit free (3)", () => {
    expect(canCreateDynamicQr({ dynamicQrCount: 2, scanCount: 0 }, free)).toBe(true);
    expect(canCreateDynamicQr({ dynamicQrCount: 3, scanCount: 0 }, free)).toBe(false);
  });

  test("enterprise unlimited QR", () => {
    expect(canCreateDynamicQr({ dynamicQrCount: 9_999, scanCount: 0 }, ent)).toBe(true);
  });

  test("scan vượt quota: không tính (nhưng redirect vẫn allow ở edge)", () => {
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 999 }, free)).toBe(true);
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 1_000 }, free)).toBe(false);
  });

  test("enterprise scan unlimited luôn tính", () => {
    expect(shouldCountScan({ dynamicQrCount: 0, scanCount: 10_000_000 }, ent)).toBe(true);
  });

  test("usage ratio cảnh báo upsell", () => {
    expect(scanUsageRatio({ dynamicQrCount: 0, scanCount: 800 }, free)).toBeCloseTo(0.8);
    expect(scanUsageRatio({ dynamicQrCount: 0, scanCount: 5_000 }, free)).toBe(1);
    expect(scanUsageRatio({ dynamicQrCount: 0, scanCount: 1 }, ent)).toBe(0);
  });
});
