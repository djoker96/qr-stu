import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";

export type CouponValidateResult =
  | {
      valid: true;
      couponId: string;
      code: string;
      discountAmount: number;
      finalAmount: number;
    }
  | { valid: false; error: "not_found" | "expired" | "exhausted" };

export function computeDiscount(
  baseAmount: number,
  discountType: "fixed" | "percent",
  discountValue: number,
): number {
  if (discountType === "fixed") return Math.min(discountValue, baseAmount);
  return Math.floor((baseAmount * discountValue) / 100);
}

export async function validateCoupon(
  db: Db,
  code: string,
  baseAmount: number,
  now: Date,
): Promise<CouponValidateResult> {
  const coupon = await db.query.coupons.findFirst({
    where: eq(schema.coupons.code, code.toUpperCase()),
  });

  if (!coupon) return { valid: false, error: "not_found" };
  if (coupon.expiresAt && coupon.expiresAt < now) return { valid: false, error: "expired" };
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, error: "exhausted" };
  }

  const discountAmount = computeDiscount(baseAmount, coupon.discountType, coupon.discountValue);
  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount,
    finalAmount: baseAmount - discountAmount,
  };
}