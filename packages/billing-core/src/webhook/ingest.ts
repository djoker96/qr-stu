import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@qr/db";
import { schema } from "@qr/db";
import type { WebhookEvent } from "../payment/gateway.ts";
import { priceForCurrency, type Currency } from "../payment/currency.ts";
import { nextPeriodEnd, type BillingCycle } from "../plans.ts";
import { createInvoice } from "../invoice/generate.ts";
import { lockCheckoutWorkspace } from "../payment/checkout.ts";
import { lapsedForCheckout } from "../subscription/state-machine.ts";
import { quoteCheckout } from "../subscription/quote.ts";

export type IngestResult =
  | { status: "processed"; paymentId: string }
  | { status: "duplicate" }
  | { status: "ignored_failed" }
  | { status: "ignored_stale" }
  | { status: "subscription_updated" }
  | { status: "refund_required"; reason: string };

function eventCurrency(event: WebhookEvent): Currency | undefined {
  if (event.currency) return event.currency;
  // Legacy gateways predate the currency field and are VND-only.
  return ["vnpay", "momo", "zalopay"].includes(event.gateway) ? "VND" : undefined;
}

function asCycle(value: string): BillingCycle {
  return value === "yearly" ? "yearly" : "monthly";
}

function providerStatus(
  value: string | undefined,
  eventType?: string,
): "trialing" | "active" | "past_due" | "cancelled" | undefined {
  switch (value?.toLowerCase()) {
    case "trialing": return "trialing";
    case "active": return "active";
    case "past_due":
    case "paused": return "past_due";
    case "canceled":
    case "cancelled": return "cancelled";
    default:
      if (eventType === "subscription.canceled" || eventType === "subscription.cancelled") return "cancelled";
      if (eventType === "subscription.paused") return "past_due";
      return undefined;
  }
}

function validDate(value: Date | undefined): Date | undefined {
  return value && Number.isFinite(value.getTime()) ? value : undefined;
}

function configuredPaddlePrice(tier: string, cycle: BillingCycle): string | undefined {
  if (tier === "free" || tier === "enterprise") return undefined;
  return process.env[`PADDLE_PRICE_${tier.toUpperCase()}_${cycle === "yearly" ? "YEARLY" : "MONTHLY"}`];
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

const SENSITIVE_WEBHOOK_KEYS = new Set([
  "card",
  "card_number",
  "card_holder_name",
  "card_expiry",
  "cvv",
  "cvc",
  "security_code",
  "payment_method_details",
]);

function redactWebhookPayload(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactWebhookPayload);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
    key,
    SENSITIVE_WEBHOOK_KEYS.has(key.toLowerCase()) ? "[redacted]" : redactWebhookPayload(nested),
  ]));
}

// Caller passes an already signature-verified event. All durable side effects
// share one DB transaction so a retry can never observe a half-applied payment.
export async function ingestWebhook(db: Db, event: WebhookEvent): Promise<IngestResult> {
  if (!event.eventId) return { status: "refund_required", reason: "event_id_missing" };

  return db.transaction(async (tx) => {
    const [logged] = await tx
      .insert(schema.webhookLogs)
      .values({
        gateway: event.gateway,
        eventId: event.eventId,
        payload: redactWebhookPayload(event.raw) as Record<string, unknown>,
        eventType: event.eventType ?? null,
        occurredAt: validDate(event.occurredAt) ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: schema.webhookLogs.id });
    if (!logged) return { status: "duplicate" };

    const needsReview = async (reason: string): Promise<IngestResult> => {
      await tx.update(schema.webhookLogs).set({
        payload: { ...redactWebhookPayload(event.raw) as Record<string, unknown>, _billing: { status: "refund_required", reason } },
      }).where(eq(schema.webhookLogs.id, logged.id));
      return { status: "refund_required", reason };
    };

    const providerId = event.subscription?.providerSubscriptionId;
    const occurredAt = validDate(event.occurredAt) ?? new Date();

    // Subscription lifecycle events carry no payment amount. They only update
    // provider linkage/status after ordering protection.
    if (event.eventType?.startsWith("subscription.")) {
      if (!providerId) return { status: "refund_required", reason: "provider_subscription_missing" };
      const subscription = await tx.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.providerSubscriptionId, providerId),
      });
      if (!subscription) return { status: "refund_required", reason: "subscription_not_found" };
      if (subscription.providerUpdatedAt && subscription.providerUpdatedAt > occurredAt) {
        return { status: "subscription_updated" };
      }
      await tx
        .update(schema.subscriptions)
        .set({
          paymentProvider: event.gateway,
          providerCustomerId: event.subscription?.providerCustomerId ?? subscription.providerCustomerId,
          providerSubscriptionId: providerId,
          providerPriceId: event.subscription?.providerPriceId ?? subscription.providerPriceId,
          providerUpdatedAt: occurredAt,
          status: providerStatus(event.subscription?.status, event.eventType) ?? subscription.status,
          currentPeriodEnd: validDate(event.subscription?.currentPeriodEnd) ?? subscription.currentPeriodEnd,
          cancelAtPeriodEnd: event.subscription?.cancelAtPeriodEnd ?? subscription.cancelAtPeriodEnd,
          updatedAt: occurredAt,
        })
        .where(eq(schema.subscriptions.id, subscription.id));
      return { status: "subscription_updated" };
    }

    if (!event.success) return { status: "ignored_failed" };

    if (!Number.isSafeInteger(event.amount) || event.amount < 0) {
      return { status: "refund_required", reason: "invalid_amount" };
    }
    const currency = eventCurrency(event);
    if (!currency) return { status: "refund_required", reason: "currency_missing" };
    if (event.orderId && !isUuid(event.orderId)) {
      return { status: "refund_required", reason: "invalid_order_id" };
    }
    let session = event.gateway !== "sepay" && event.orderId
      ? await tx.query.paymentSessions.findFirst({ where: eq(schema.paymentSessions.id, event.orderId) })
      : undefined;

    if (event.gateway === "sepay") {
      if (!event.paymentCode) return needsReview("payment_code_missing");
      const matches = await tx.select({
        id: schema.paymentSessions.id,
        workspaceId: schema.paymentSessions.workspaceId,
      }).from(schema.paymentSessions).where(and(
        eq(schema.paymentSessions.gateway, "sepay"),
        eq(schema.paymentSessions.payContent, event.paymentCode),
      )).limit(2);
      const matched = matches[0];
      if (matches.length !== 1 || !matched) return needsReview(matches.length ? "payment_code_ambiguous" : "session_not_found");
      // Use the same workspace lock as checkout issuance, then lock the session.
      // This prevents a stale quote from becoming payable while another session
      // is applying the subscription change that supplied its proration credit.
      await lockCheckoutWorkspace(tx, matched.workspaceId);
      const [locked] = await tx.select().from(schema.paymentSessions)
        .where(eq(schema.paymentSessions.id, matched.id)).limit(1).for("update");
      if (!locked) return needsReview("session_not_found");
      session = locked;
      if (event.orderId && event.orderId !== session.id) return needsReview("payment_code_mismatch");
      if (session.status === "paid") return { status: "duplicate" };
      if (session.status !== "pending") return needsReview("session_expired");
      const paidAt = validDate(event.occurredAt);
      if (!paidAt || paidAt.getTime() < Math.floor(session.createdAt.getTime() / 1000) * 1000 || paidAt > session.expiresAt) {
        return needsReview("payment_outside_session");
      }
    }

    if (session && session.gateway !== event.gateway) {
      return { status: "refund_required", reason: "gateway_mismatch" };
    }

    // Paddle copies transaction custom_data to recurring renewal transactions,
    // so a renewal can carry the original payment-session ID while having a
    // new provider transaction ID. Match those events by the provider
    // subscription instead of treating them as a second payment attempt.
    if (session?.gateway === "paddle") {
      if (!event.providerTransactionId) {
        return { status: "refund_required", reason: "provider_transaction_missing" };
      }
      const subscriptionUpdateSession = session.gatewayOrderId?.startsWith("sub_");
      if (event.providerTransactionId !== session.gatewayOrderId && !subscriptionUpdateSession) {
        const linked = providerId
          ? await tx.query.subscriptions.findFirst({
              where: eq(schema.subscriptions.providerSubscriptionId, providerId),
            })
          : undefined;
        if (!linked || session.status !== "paid") {
          return { status: "refund_required", reason: "provider_transaction_mismatch" };
        }
        session = undefined;
      }
    }

    let planTier: "free" | "pro" | "premium" | "enterprise";
    let billingCycle: BillingCycle;
    let workspaceId: string;
    let subscriptionId: string | undefined;

    if (session) {
      if (session.currency !== currency) return needsReview("currency_mismatch");
      if (session.amount !== event.amount) return needsReview("amount_mismatch");
      if (session.gateway === "sepay" && !event.providerTransactionId) {
        return needsReview("provider_transaction_missing");
      }
      if (session.gateway === "paddle" && event.subscription?.providerPriceId) {
        const configured = configuredPaddlePrice(session.planTier, asCycle(session.billingCycle));
        if (configured && configured !== event.subscription.providerPriceId) {
          return { status: "refund_required", reason: "provider_price_mismatch" };
        }
      }
      planTier = session.planTier;
      billingCycle = asCycle(session.billingCycle);
      workspaceId = session.workspaceId;
      subscriptionId = session.subscriptionId ?? undefined;
    } else {
      // Paddle renewals do not have a local payment session. Match them to the
      // provider subscription and current catalog price.
      if (!providerId) return { status: "refund_required", reason: "session_not_found" };
      const subscription = await tx.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.providerSubscriptionId, providerId),
      });
      if (!subscription) return { status: "refund_required", reason: "subscription_not_found" };
      planTier = subscription.planTier;
      billingCycle = asCycle(subscription.billingCycle);
      workspaceId = subscription.workspaceId;
      subscriptionId = subscription.id;
      if (subscription.currency !== currency) {
        return { status: "refund_required", reason: "currency_mismatch" };
      }
      if (event.subscription?.providerPriceId) {
        const configured = configuredPaddlePrice(subscription.planTier, asCycle(subscription.billingCycle));
        if (configured && configured !== event.subscription.providerPriceId) {
          return { status: "refund_required", reason: "provider_price_mismatch" };
        }
      }
      const expected = priceForCurrency(planTier, billingCycle, currency);
      if (expected <= 0 || expected !== event.amount) {
        return { status: "refund_required", reason: "amount_mismatch" };
      }
    }

    const current = subscriptionId
      ? await tx.query.subscriptions.findFirst({ where: eq(schema.subscriptions.id, subscriptionId) })
      : await tx.query.subscriptions.findFirst({ where: eq(schema.subscriptions.workspaceId, workspaceId) });
    if (session?.gateway === "sepay" && !session.couponId && session.discountAmount > 0) {
      const currentQuote = current ? quoteCheckout({
        now: session.createdAt,
        currency: session.currency,
        targetTier: session.planTier,
        targetCycle: asCycle(session.billingCycle),
        current: {
          tier: current.planTier,
          cycle: asCycle(current.billingCycle),
          currency: current.currency,
          periodEnd: current.currentPeriodEnd,
        },
      }) : undefined;
      if (
        !currentQuote ||
        currentQuote.creditApplied !== session.discountAmount ||
        currentQuote.amountDue !== session.amount
      ) {
        return needsReview("session_credit_stale");
      }
    }
    // Paddle may deliver an older transaction after a newer subscription
    // update. Ignore it before creating a payment or invoice.
    const staleProviderEvent = Boolean(
      event.gateway === "paddle" && current?.providerUpdatedAt && current.providerUpdatedAt > occurredAt,
    );
    if (staleProviderEvent && !session) {
      return { status: "ignored_stale" };
    }

    const gatewayTxnId = event.providerTransactionId ?? event.eventId;
    const [payment] = await tx
      .insert(schema.payments)
      .values({
        sessionId: session?.id ?? null,
        workspaceId,
        gateway: event.gateway,
        currency,
        amount: event.amount,
        status: "success",
        gatewayTxnId,
        planTier,
        billingCycle,
      })
      .onConflictDoNothing()
      .returning({ id: schema.payments.id });
    if (!payment) return { status: "duplicate" };
    const paymentId = payment.id;

    if (session) {
      await tx
        .update(schema.paymentSessions)
        .set({
          status: "paid",
          gatewayOrderId: session.gateway === "paddle" && session.gatewayOrderId?.startsWith("sub_")
            ? event.providerTransactionId ?? event.eventId
            : session.gatewayOrderId ?? event.providerTransactionId ?? event.eventId,
        })
        .where(eq(schema.paymentSessions.id, session.id));
    }

    const restart = !!(session && current && lapsedForCheckout(current, occurredAt));
    const changesPlan = restart || Boolean(
      session && current &&
      (current.planTier !== planTier || asCycle(current.billingCycle) !== billingCycle),
    );
    const providerPeriodEnd = validDate(event.subscription?.currentPeriodEnd);
    const existingPeriodEnd = current?.currentPeriodEnd;
    const periodBase = !changesPlan && existingPeriodEnd && existingPeriodEnd > occurredAt
      ? existingPeriodEnd
      : occurredAt;
    const periodEnd = providerPeriodEnd ?? nextPeriodEnd(billingCycle, periodBase);
    const providerChanged = restart || Boolean(current && current.paymentProvider && current.paymentProvider !== event.gateway);
    const values = {
      planTier,
      billingCycle,
      currency,
      paymentProvider: event.gateway,
      providerCustomerId: providerChanged
        ? event.subscription?.providerCustomerId ?? null
        : event.subscription?.providerCustomerId ?? current?.providerCustomerId ?? null,
      providerSubscriptionId: providerChanged
        ? providerId ?? null
        : providerId ?? current?.providerSubscriptionId ?? null,
      providerPriceId: providerChanged
        ? event.subscription?.providerPriceId ?? null
        : event.subscription?.providerPriceId ?? current?.providerPriceId ?? null,
      providerUpdatedAt: occurredAt,
      status: providerStatus(event.subscription?.status, event.eventType) ?? ("active" as const),
      currentPeriodEnd: periodEnd,
      graceEndsAt: null,
      cancelAtPeriodEnd: event.subscription?.cancelAtPeriodEnd ?? false,
      pendingTier: changesPlan ? null : current?.pendingTier ?? null,
      pendingCycle: changesPlan ? null : current?.pendingCycle ?? null,
      updatedAt: occurredAt,
    };
    if (current) {
      if (!staleProviderEvent) {
        await tx.update(schema.subscriptions).set(values).where(eq(schema.subscriptions.id, current.id));
      } else if (changesPlan) {
        // A newer subscription.updated event can arrive before its older paid
        // transaction. Preserve provider dates while applying paid entitlements.
        await tx.update(schema.subscriptions).set({
          planTier,
          billingCycle,
          currency,
          paymentProvider: event.gateway,
          pendingTier: null,
          pendingCycle: null,
        }).where(eq(schema.subscriptions.id, current.id));
      }
    } else {
      await tx.insert(schema.subscriptions).values({ workspaceId, ...values });
    }

    // Keep invoice creation in the same transaction. If it fails, the payment
    // and webhook log roll back so the provider can safely retry the event.
    await createInvoice(tx, paymentId, {}, occurredAt);

    if (planTier !== "free" && event.amount > 0) {
      const { users, workspaces } = schema;
      // Wait for a concurrent startProTrial before deciding whether this payment converts it.
      const [owner] = await tx.select({
        id: users.id, start: users.proTrialStartedAt, end: users.proTrialEndsAt, converted: users.proTrialConvertedAt,
      }).from(users).innerJoin(workspaces, eq(users.id, workspaces.ownerId))
        .where(eq(workspaces.id, workspaceId)).for("update", { of: users });
      if (owner?.start && owner.start <= occurredAt && owner.end && owner.end > occurredAt && !owner.converted) {
        await tx.update(users).set({ proTrialConvertedAt: occurredAt }).where(eq(users.id, owner.id));
        await tx.insert(schema.proTrialEvents).values({
          userId: owner.id, kind: "pro_trial_converted", occurredAt,
        });
      }
    }

    if (session?.couponId && session.discountAmount > 0) {
      await tx.insert(schema.couponUses).values({
        couponId: session.couponId,
        workspaceId,
        paymentId,
        discountAmount: session.discountAmount,
      });
      await tx
        .update(schema.coupons)
        .set({ usedCount: sql`${schema.coupons.usedCount} + 1` })
        .where(eq(schema.coupons.id, session.couponId));
    }

    return { status: "processed", paymentId };
  });
}
