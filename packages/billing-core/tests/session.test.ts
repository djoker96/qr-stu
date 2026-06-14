import { test, expect, describe } from "bun:test";
import { createSession, isExpired, buildPayContent } from "../src/payment/session.ts";

const input = {
  workspaceId: "ws1",
  gateway: "vnpay" as const,
  planTier: "pro" as const,
  billingCycle: "monthly" as const,
  amount: 199_000,
  orderId: "ORD123",
};

describe("payment session TTL 10 phút", () => {
  const now = new Date("2026-06-14T10:00:00Z");

  test("session mới pending, expires = now + 10 phút", () => {
    const s = createSession(input, now);
    expect(s.status).toBe("pending");
    expect(s.expiresAt.getTime() - now.getTime()).toBe(10 * 60_000);
  });

  test("chưa hết hạn ở phút thứ 9", () => {
    const s = createSession(input, now);
    expect(isExpired(s, new Date(now.getTime() + 9 * 60_000))).toBe(false);
  });

  test("hết hạn ở phút thứ 10", () => {
    const s = createSession(input, now);
    expect(isExpired(s, new Date(now.getTime() + 10 * 60_000))).toBe(true);
  });

  test("nội dung CK có tier + orderId, uppercase", () => {
    expect(buildPayContent(input)).toBe("QRSAAS PRO ORD123");
  });
});
