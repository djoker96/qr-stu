import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { checkRateLimit, rateLimitKey } from "@qr/auth";
import { getDb, schema, type Db } from "@qr/db";
import {
  lapsedForCheckout,
  lockCheckoutWorkspace,
  prepareCheckout,
  NotCheckoutableError,
  GatewayNotConfiguredError,
  CheckoutRoutingError,
  CouponsDisabledError,
  quoteCheckout,
  getGateway,
  type Tier,
  type BillingCycle,
} from "@qr/billing-core";
import { renderPngDataUrl } from "@qr/qr";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";
import {
  isBillingCountryCode,
  normalizeBillingCountry,
} from "@/lib/billing-country.ts";
import { getRateStore } from "@/lib/auth/deps.ts";

export const runtime = "nodejs";

interface Body {
  workspaceId?: string;
  planTier?: Tier;
  billingCycle?: BillingCycle;
  couponCode?: string;
  quotedAmount?: number;
}

export async function POST(req: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = ((await req.json().catch(() => ({}))) ?? {}) as Body;
  const { workspaceId, planTier, billingCycle } = body;

  if (!workspaceId || !planTier || !billingCycle) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (!(planTier === "pro" || planTier === "premium") || !(billingCycle === "monthly" || billingCycle === "yearly")) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (Object.prototype.hasOwnProperty.call(body, "couponCode")) {
    return NextResponse.json({ error: "coupons_disabled" }, { status: 400 });
  }
  try {
    await requireMembership(user.id, workspaceId, "billing:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const country = normalizeBillingCountry(user.country);
  if (!isBillingCountryCode(country)) {
    return NextResponse.json({ error: "billing_country_required" }, { status: 400 });
  }
  const gateway = country === "VN" ? "sepay" : "paddle";

  if (gateway === "paddle" && process.env.PADDLE_ENABLED !== "true") {
    return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
  }
  if (gateway === "paddle") {
    const rate = await checkRateLimit(
      getRateStore(),
      rateLimitKey("paddle-checkout", `${user.id}:${workspaceId}`),
      { max: 10, windowMs: 15 * 60_000 },
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "too_many_requests" },
        { status: 429, headers: { "retry-after": String(Math.ceil(rate.retryAfterMs / 1000)) } },
      );
    }
  }

  try {
    const db = getDb();
    const createCheckoutResponse = async (checkoutDb: Db): Promise<Response> => {
      const quoteTime = new Date();
      const stored = await checkoutDb.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.workspaceId, workspaceId),
      });
      const currentSubscription = stored && !lapsedForCheckout(stored, quoteTime) ? stored : undefined;
      if (currentSubscription && currentSubscription.status !== "active") {
        return NextResponse.json({ error: "subscription_not_active" }, { status: 400 });
      }
      if (currentSubscription?.billingCycle === "yearly" && billingCycle === "monthly") {
        return NextResponse.json({ error: "cycle_change_not_supported" }, { status: 400 });
      }
      if (
        currentSubscription?.paymentProvider &&
        currentSubscription.paymentProvider !== gateway &&
        currentSubscription.planTier !== "free"
      ) {
        return NextResponse.json({ error: "gateway_change_not_supported" }, { status: 400 });
      }
      const quote = quoteCheckout({
        now: quoteTime,
        currency: country === "VN" ? "VND" : "USD",
        targetTier: planTier,
        targetCycle: billingCycle,
        current: currentSubscription ? {
          tier: currentSubscription.planTier,
          cycle: currentSubscription.billingCycle === "yearly" ? "yearly" : "monthly",
          currency: currentSubscription.currency,
          periodEnd: currentSubscription.currentPeriodEnd,
        } : undefined,
      });
      let amountDue = quote.amountDue;
      let taxAmount = 0;
      let totalAmount = amountDue;
      let providerPeriodEnd: Date | undefined;
      const updatesExistingPaddle = gateway === "paddle" && quote.operation === "change" &&
        currentSubscription?.status === "active" && currentSubscription.providerSubscriptionId;
      if (updatesExistingPaddle) {
        const providerQuote = await getGateway("paddle").previewSubscriptionChange?.(
          currentSubscription.providerSubscriptionId!, planTier, billingCycle,
        );
        if (!providerQuote) return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
        amountDue = providerQuote.amount;
        taxAmount = providerQuote.tax;
        totalAmount = providerQuote.total;
        providerPeriodEnd = providerQuote.nextBilledAt;
      }
      if (body.quotedAmount !== undefined && body.quotedAmount !== amountDue) {
        return NextResponse.json({
          error: "quote_changed",
          quote: { ...quote, amountDue, taxAmount, totalAmount, periodEnd: providerPeriodEnd ?? quote.periodEnd },
        }, { status: 409 });
      }
      const configuredAppUrl = (process.env.PUBLIC_APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "");
      if (!configuredAppUrl) return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
      const checkoutInput = {
          workspaceId,
          planTier,
          billingCycle,
          gateway,
          billingCountry: country,
          customerEmail: user.email,
          subscriptionId: currentSubscription?.id,
          creditApplied: gateway === "sepay" ? quote.creditApplied : 0,
          amountOverride: updatesExistingPaddle ? amountDue : undefined,
          providerSubscriptionId: updatesExistingPaddle ? currentSubscription.providerSubscriptionId! : undefined,
          returnUrl: `${configuredAppUrl}/workspaces/${encodeURIComponent(workspaceId)}/billing`,
          enforceRouting: true,
        } as const;
      const checkout = gateway === "paddle"
        ? await checkoutDb.transaction(async (tx) => {
            await lockCheckoutWorkspace(tx, workspaceId);
            const pending = await tx.query.paymentSessions.findFirst({
              where: and(
                eq(schema.paymentSessions.workspaceId, workspaceId),
                eq(schema.paymentSessions.gateway, "paddle"),
                eq(schema.paymentSessions.planTier, planTier),
                eq(schema.paymentSessions.billingCycle, billingCycle),
                eq(schema.paymentSessions.billingCountry, country),
                eq(schema.paymentSessions.currency, "USD"),
                eq(schema.paymentSessions.status, "pending"),
                currentSubscription
                  ? eq(schema.paymentSessions.subscriptionId, currentSubscription.id)
                  : isNull(schema.paymentSessions.subscriptionId),
              ),
            });
            if (pending && pending.expiresAt > new Date() && pending.amount === amountDue) {
              return { pending, result: undefined, error: undefined };
            }
            try {
              return { pending: undefined, result: await prepareCheckout(tx, checkoutInput, new Date()), error: undefined };
            } catch (error) {
              // Keep the transaction's state for reconciliation after an uncertain provider response.
              return { pending: undefined, result: undefined, error };
            }
          })
        : {
            pending: undefined,
            result: await prepareCheckout(checkoutDb, checkoutInput, gateway === "sepay" ? quoteTime : new Date()),
            error: undefined,
          };
      if (checkout.error) throw checkout.error;
      if (checkout.pending) {
        const { pending } = checkout;
        return NextResponse.json({
          sessionId: pending.id,
          planTier: pending.planTier,
          gateway: pending.gateway,
          originalAmount: pending.amount + pending.discountAmount,
          discountAmount: pending.discountAmount,
          creditApplied: 0,
          amount: pending.amount,
          payContent: pending.payContent,
          gatewayOrderId: pending.gatewayOrderId,
          currency: pending.currency,
          checkoutType: "provider",
          expiresAt: pending.expiresAt.toISOString(),
          subscriptionId: pending.subscriptionId,
          operation: quote.operation,
          billingCycle: quote.billingCycle,
          periodStart: quote.periodStart.toISOString(),
          periodEnd: (providerPeriodEnd ?? quote.periodEnd).toISOString(),
          daysLeft: quote.daysLeft,
          periodDays: quote.periodDays,
          taxAmount,
          totalAmount,
        });
      }
      const result = checkout.result!;
      const qrImage = result.qrImage ?? (result.qrPayload
        ? result.qrPayload.startsWith("data:")
          ? result.qrPayload
          : await renderPngDataUrl(result.qrPayload)
        : undefined);
      return NextResponse.json({
        sessionId: result.sessionId,
        planTier: checkoutInput.planTier,
        gateway: result.gateway,
        originalAmount: result.originalAmount,
        discountAmount: result.discountAmount,
        creditApplied: result.creditApplied,
        amount: result.amount,
        couponCode: result.couponCode,
        payContent: result.payContent,
        qrImage,
        gatewayOrderId: result.gatewayOrderId,
        currency: result.currency,
        checkoutType: result.checkoutType,
        payUrl: result.payUrl,
        formAction: result.formAction,
        formFields: result.formFields,
        providerTransactionId: result.providerTransactionId,
        expiresAt: result.expiresAt.toISOString(),
        subscriptionId: result.subscriptionId,
        operation: quote.operation,
        billingCycle: quote.billingCycle,
        periodStart: quote.periodStart.toISOString(),
        periodEnd: (providerPeriodEnd ?? quote.periodEnd).toISOString(),
        daysLeft: quote.daysLeft,
        periodDays: quote.periodDays,
        taxAmount,
        totalAmount,
      });
    };
    if (gateway === "sepay") {
      return db.transaction(async (tx) => {
        await lockCheckoutWorkspace(tx, workspaceId);
        return createCheckoutResponse(tx);
      });
    }
    return createCheckoutResponse(db);
  } catch (e) {
    if (e instanceof NotCheckoutableError) {
      return NextResponse.json({ error: "not_checkoutable" }, { status: 400 });
    }
    if (e instanceof GatewayNotConfiguredError) {
      return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
    }
    if (e instanceof CheckoutRoutingError) {
      return NextResponse.json({ error: "gateway_country_mismatch" }, { status: 400 });
    }
    if (e instanceof CouponsDisabledError) {
      return NextResponse.json({ error: "coupons_disabled" }, { status: 400 });
    }
    throw e;
  }
}
