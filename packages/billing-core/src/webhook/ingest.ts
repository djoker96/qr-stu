import { eq, sql } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import type { WebhookEvent } from "../payment/gateway.ts";
import { nextPeriodEnd, type BillingCycle } from "../plans.ts";
import { createInvoice } from "../invoice/generate.ts";

export type IngestResult =
  | { status: "processed"; paymentId: string } // thành công, sub kích hoạt
  | { status: "duplicate" } // idempotent: đã xử lý trước đó
  | { status: "ignored_failed" } // gateway báo fail
  | { status: "refund_required"; reason: string }; // Q4: tiền về nhưng không khớp

// Ingest IPN/webhook: idempotent theo (gateway, eventId). Caller phải verify chữ ký TRƯỚC.
// orderId của event = id của payment_sessions.
export async function ingestWebhook(db: Db, event: WebhookEvent): Promise<IngestResult> {
  // 1) Idempotency insert-first. Trùng -> no-op (duplicate).
  const logged = await db
    .insert(schema.webhookLogs)
    .values({ gateway: event.gateway, eventId: event.eventId, payload: event.raw })
    .onConflictDoNothing()
    .returning({ id: schema.webhookLogs.id });
  if (logged.length === 0) return { status: "duplicate" };

  if (!event.success) return { status: "ignored_failed" };

  // 2) Tìm session theo orderId.
  const session = await db.query.paymentSessions.findFirst({
    where: eq(schema.paymentSessions.id, event.orderId),
  });

  // Tiền về nhưng không tìm thấy session -> reconciliation (Q4): refund + alert.
  if (!session) {
    return { status: "refund_required", reason: "session_not_found" };
  }
  // Số tiền không khớp -> refund (Q4).
  if (session.amount !== event.amount) {
    return { status: "refund_required", reason: "amount_mismatch" };
  }

  // 3) Ghi payment + kích hoạt subscription (kể cả khi session đã expired: tiền khớp -> activate, Q4).
  const [payment] = await db
    .insert(schema.payments)
    .values({
      sessionId: session.id,
      workspaceId: session.workspaceId,
      gateway: event.gateway,
      amount: event.amount,
      status: "success",
      gatewayTxnId: event.eventId,
    })
    .returning({ id: schema.payments.id });

  await db
    .update(schema.paymentSessions)
    .set({ status: "paid" })
    .where(eq(schema.paymentSessions.id, session.id));

  // upsert subscription -> active cho workspace
  const now = new Date();
  const periodEnd = nextPeriodEnd(session.billingCycle as BillingCycle, now);
  const existing = await db.query.subscriptions.findFirst({
    where: eq(schema.subscriptions.workspaceId, session.workspaceId),
  });
  if (existing) {
    await db
      .update(schema.subscriptions)
      .set({ planTier: session.planTier, billingCycle: session.billingCycle, status: "active", currentPeriodEnd: periodEnd })
      .where(eq(schema.subscriptions.id, existing.id));
  } else {
    await db.insert(schema.subscriptions).values({
      workspaceId: session.workspaceId,
      planTier: session.planTier,
      billingCycle: session.billingCycle,
      status: "active",
      currentPeriodEnd: periodEnd,
    });
  }

  // 4) Plan change: apply tier/cycle/credit when session linked to a subscription.
  if (session.subscriptionId) {
    const { applyTierChange } = await import("../subscription/lifecycle.ts");
    const cycle = session.billingCycle === "yearly" ? "yearly" : "monthly";
    await applyTierChange(db, session.subscriptionId, session.planTier, cycle, 0, payment!.id, now);
  }

  // 5) Generate invoice for this payment.
  try {
    await createInvoice(db, payment!.id, {}, now);
  } catch {
    // Non-critical: invoice generation failure shouldn't block payment processing
  }

  // 6) Record coupon use if session had one.
  if (session.couponId && session.discountAmount > 0) {
    await db.insert(schema.couponUses).values({
      couponId: session.couponId,
      workspaceId: session.workspaceId,
      paymentId: payment!.id,
      discountAmount: session.discountAmount,
    });
    await db
      .update(schema.coupons)
      .set({ usedCount: sql`${schema.coupons.usedCount} + 1` })
      .where(eq(schema.coupons.id, session.couponId));
  }

  return { status: "processed", paymentId: payment!.id };
}
