import { eq } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { priceFor, type Tier, type BillingCycle } from "../plans.ts";
import { PAYMENT_SESSION_TTL_MINUTES } from "../subscription/state-machine.ts";
import { buildPayContent } from "./session.ts";
import type { GatewayName } from "./gateway.ts";

export interface CheckoutRequest {
  workspaceId: string;
  planTier: Tier;
  billingCycle: BillingCycle;
  gateway: GatewayName;
}

export interface CheckoutResult {
  sessionId: string;
  gateway: GatewayName;
  amount: number;
  payContent: string;
  qrPayload: string;
  expiresAt: Date;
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
  const amount = priceFor(input.planTier, input.billingCycle);
  // Free = 0, Enterprise = -1 (báo giá riêng) → không checkout tự phục vụ.
  if (amount <= 0) throw new NotCheckoutableError(input.planTier);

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
      payContent: "PENDING",
      expiresAt,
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

  return { sessionId, gateway: input.gateway, amount, payContent, qrPayload, expiresAt };
}
