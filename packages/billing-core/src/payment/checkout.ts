import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { priceFor, type Tier, type BillingCycle } from "../plans.ts";
import { PAYMENT_SESSION_TTL_MINUTES } from "../subscription/state-machine.ts";
import { buildPayContent } from "./session.ts";
import type { GatewayName } from "./gateway.ts";
import { validateCoupon } from "../coupon/validate.ts";

export interface CheckoutRequest {
  workspaceId: string;
  planTier: Tier;
  billingCycle: BillingCycle;
  gateway: GatewayName;
  couponCode?: string;
  subscriptionId?: string;
}

export interface CheckoutResult {
  sessionId: string;
  gateway: GatewayName;
  originalAmount: number;
  discountAmount: number;
  amount: number;
  couponCode?: string;
  payContent: string;
  qrPayload: string;
  expiresAt: Date;
  subscriptionId?: string;
}

export class NotCheckoutableError extends Error {
  constructor(tier: Tier) {
    super(`Tier không thể checkout trực tiếp: ${tier}`);
    this.name = "NotCheckoutableError";
  }
}

// Tạo PaymentSession (TTL 10') + data màn thanh toán. Clock inject để test.
export async function prepareCheckout(
  db: Db,
  input: CheckoutRequest,
  now: Date,
): Promise<CheckoutResult> {
  const originalAmount = priceFor(input.planTier, input.billingCycle);
  // Free = 0, Enterprise = -1 (báo giá riêng) → không checkout tự phục vụ.
  if (originalAmount <= 0) throw new NotCheckoutableError(input.planTier);

  let discountAmount = 0;
  let couponId: string | undefined;
  let couponCode: string | undefined;

  if (input.couponCode) {
    const result = await validateCoupon(db, input.couponCode, originalAmount, now);
    if (result.valid) {
      discountAmount = result.discountAmount;
      couponId = result.couponId;
      couponCode = result.code;
    }
  }

  const amount = originalAmount - discountAmount;
  const expiresAt = new Date(now.getTime() + PAYMENT_SESSION_TTL_MINUTES * 60_000);

  // Insert trước để lấy id làm orderId, rồi cập nhật payContent/qrPayload.
  const [created] = await db
    .insert(schema.paymentSessions)
    .values({
      workspaceId: input.workspaceId,
      gateway: input.gateway,
      planTier: input.planTier,
      billingCycle: input.billingCycle,
      amount,
      discountAmount,
      couponId: couponId ?? null,
      payContent: "PENDING",
      expiresAt,
      subscriptionId: input.subscriptionId ?? null,
    })
    .returning({ id: schema.paymentSessions.id });

  const sessionId = created!.id;
  const payContent = buildPayContent({
    workspaceId: input.workspaceId,
    gateway: input.gateway,
    planTier: input.planTier,
    billingCycle: input.billingCycle,
    amount,
    orderId: sessionId,
  });
  const qrPayload = `${payContent}|${amount}`; // placeholder; adapter sinh VietQR/ví thật sau

  await db
    .update(schema.paymentSessions)
    .set({ payContent, qrPayload })
    .where(eq(schema.paymentSessions.id, sessionId));

  return {
    sessionId,
    gateway: input.gateway,
    originalAmount,
    discountAmount,
    amount,
    couponCode,
    payContent,
    qrPayload,
    expiresAt,
    subscriptionId: input.subscriptionId,
  };
}