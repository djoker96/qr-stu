import { eq, and, sql } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import { type Tier, type BillingCycle, type Currency } from "../plans.ts";
import { checkoutPolicy, normalizeCountry, priceForCurrency } from "./currency.ts";
import { PAYMENT_SESSION_TTL_MINUTES } from "../subscription/state-machine.ts";
import { buildPayContent } from "./session.ts";
import type { GatewayName } from "./gateway.ts";
import { validateCoupon } from "../coupon/validate.ts";
import { getGateway } from "./adapters/registry.ts";

export interface CheckoutRequest {
  workspaceId: string;
  planTier: Tier;
  billingCycle: BillingCycle;
  gateway: GatewayName;
  couponCode?: string;
  subscriptionId?: string;
  returnUrl?: string;
  billingCountry?: string;
  customerEmail?: string;
  /** Server-computed VND proration only; never accept this from a client body. */
  creditApplied?: number;
  /** Provider-verified subtotal for an existing subscription change. */
  amountOverride?: number;
  providerSubscriptionId?: string;
  /** New API routes set this; legacy internal callers can keep their old gateway. */
  enforceRouting?: boolean;
}

export interface CheckoutResult {
  sessionId: string;
  gateway: GatewayName;
  originalAmount: number;
  discountAmount: number;
  creditApplied: number;
  amount: number;
  currency: Currency;
  couponCode?: string;
  payContent: string;
  qrPayload: string;
  qrImage?: string;
  gatewayOrderId: string;
  expiresAt: Date;
  subscriptionId?: string;
  checkoutType: "qr" | "redirect" | "form_post" | "paddle" | "provider";
  payUrl?: string;
  formAction?: string;
  formFields?: Record<string, string>;
  providerTransactionId?: string;
}

export class NotCheckoutableError extends Error {
  constructor(tier: Tier) {
    super(`Tier không thể checkout trực tiếp: ${tier}`);
    this.name = "NotCheckoutableError";
  }
}

export class CheckoutRoutingError extends Error {
  constructor() {
    super("Gateway is not available for this billing country");
    this.name = "CheckoutRoutingError";
  }
}

export class CouponsDisabledError extends Error {
  constructor() {
    super("Coupons are temporarily disabled for new checkout sessions");
    this.name = "CouponsDisabledError";
  }
}

/** Serialize checkout issuance and SePay completion inside the caller's transaction. */
export async function lockCheckoutWorkspace(db: Db, workspaceId: string): Promise<void> {
  await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`checkout:${workspaceId}`}, 0))`);
}

// Tạo PaymentSession (TTL 10') + data màn thanh toán. Clock inject để test.
// Mới hủy cũ: mark pending sessions cũ của workspace = expired trước khi tạo mới.
export async function prepareCheckout(
  db: Db,
  input: CheckoutRequest,
  now: Date,
): Promise<CheckoutResult> {
  const billingCountry = normalizeCountry(input.billingCountry);
  if (
    input.enforceRouting &&
    (typeof input.billingCountry !== "string" || !input.billingCountry.trim() || !/^[A-Z]{2}$/.test(billingCountry))
  ) {
    throw new CheckoutRoutingError();
  }
  const policy = checkoutPolicy(billingCountry, input.gateway);
  if (input.enforceRouting && !policy.allowed) throw new CheckoutRoutingError();
  const currency = policy.currency;
  if (input.couponCode && currency === "USD") throw new CouponsDisabledError();
  const originalAmount = input.amountOverride ?? priceForCurrency(input.planTier, input.billingCycle, currency);
  // Free = 0, Enterprise = -1 (báo giá riêng) → không checkout tự phục vụ.
  if (originalAmount <= 0) throw new NotCheckoutableError(input.planTier);

  const requestedCredit = Number.isSafeInteger(input.creditApplied) ? input.creditApplied! : 0;
  const creditApplied = currency === "VND"
    ? Math.min(originalAmount, Math.max(0, requestedCredit))
    : 0;
  let discountAmount = creditApplied;
  let couponId: string | undefined;
  let couponCode: string | undefined;

  if (input.couponCode) {
    const result = await validateCoupon(db, input.couponCode, originalAmount, now);
    if (result.valid) {
      discountAmount = creditApplied + Math.min(result.discountAmount, originalAmount - creditApplied);
      couponId = result.couponId;
      couponCode = result.code;
    }
  }

  const amount = originalAmount - discountAmount;
  // A zero-value bank QR lets the payer choose the amount. Never issue one.
  if (input.gateway === "sepay" && amount <= 0) throw new NotCheckoutableError(input.planTier);
  const expiresAt = new Date(now.getTime() + PAYMENT_SESSION_TTL_MINUTES * 60_000);

  // Mark pending sessions cũ của workspace = expired (mới hủy cũ)
  await db
    .update(schema.paymentSessions)
    .set({ status: "expired" })
    .where(
      and(
        eq(schema.paymentSessions.workspaceId, input.workspaceId),
        eq(schema.paymentSessions.status, "pending"),
      ),
    );

  // Insert trước để lấy id làm orderId, rồi cập nhật payContent/qrPayload.
  const [created] = await db
    .insert(schema.paymentSessions)
    .values({
      workspaceId: input.workspaceId,
      gateway: input.gateway,
      planTier: input.planTier,
      billingCycle: input.billingCycle,
      amount,
      currency,
      discountAmount,
      couponId: couponId ?? null,
      payContent: "PENDING",
      expiresAt,
      subscriptionId: input.subscriptionId ?? null,
      billingCountry: input.billingCountry ? billingCountry : null,
      gatewayOrderId: input.providerSubscriptionId ?? null,
      createdAt: now,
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

  // Gọi adapter thật để lấy QR payload + gatewayOrderId
  const adapter = getGateway(input.gateway);
  let checkoutSession;
  try {
    checkoutSession = input.gateway === "paddle" && input.providerSubscriptionId && "updateSubscription" in adapter
      ? await adapter.updateSubscription!(input.providerSubscriptionId, input.planTier, input.billingCycle, {
          orderId: sessionId,
          workspaceId: input.workspaceId,
        })
      : await adapter.createCheckout({
          workspaceId: input.workspaceId,
          amount,
          currency,
          orderId: sessionId,
          payContent,
          returnUrl: input.returnUrl,
          planTier: input.planTier,
          billingCycle: input.billingCycle,
          customerEmail: input.customerEmail,
          billingCountry: input.billingCountry,
        });
  } catch (error) {
    // Paddle has no client-supplied idempotency key for subscription updates.
    // Keep an ambiguous attempt pending so retries reconcile it instead of charging again.
    if (!(input.gateway === "paddle" && input.providerSubscriptionId)) {
      await db.update(schema.paymentSessions).set({ status: "expired" }).where(eq(schema.paymentSessions.id, sessionId));
    }
    throw error;
  }

  await db
    .update(schema.paymentSessions)
    .set({
      payContent,
      qrPayload: checkoutSession.qrPayload || null,
      gatewayOrderId: checkoutSession.gatewayOrderId,
    })
    .where(eq(schema.paymentSessions.id, sessionId));

  return {
    sessionId,
    gateway: input.gateway,
    originalAmount,
    discountAmount,
    creditApplied,
    amount,
    currency,
    couponCode,
    payContent,
    qrPayload: checkoutSession.qrPayload,
    qrImage: checkoutSession.qrImage,
    gatewayOrderId: checkoutSession.gatewayOrderId,
    expiresAt,
    subscriptionId: input.subscriptionId,
    checkoutType: checkoutSession.checkoutType ?? (checkoutSession.payUrl ? "redirect" : "qr"),
    payUrl: checkoutSession.payUrl,
    formAction: checkoutSession.formAction,
    formFields: checkoutSession.formFields,
    providerTransactionId: checkoutSession.providerTransactionId,
  };
}
