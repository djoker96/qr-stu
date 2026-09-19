import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@qr/db";
import {
  prepareCheckout,
  NotCheckoutableError,
  GatewayNotConfiguredError,
  CheckoutRoutingError,
  CouponsDisabledError,
  isGatewayName,
  normalizeCountry,
  priceForCurrency,
  prorationCredit,
  type Tier,
  type BillingCycle,
} from "@qr/billing-core";
import { renderPngDataUrl } from "@qr/qr";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

interface Body {
  workspaceId?: string;
  planTier?: Tier;
  billingCycle?: BillingCycle;
  gateway?: string;
  billingCountry?: string;
  residencyConfirmed?: boolean;
  couponCode?: string;
}

export async function POST(req: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = ((await req.json().catch(() => ({}))) ?? {}) as Body;
  const { workspaceId, planTier, billingCycle, gateway, billingCountry, residencyConfirmed } = body;

  if (!workspaceId || !planTier || !billingCycle || !gateway || !isGatewayName(gateway)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (!(planTier === "pro" || planTier === "premium") || !(billingCycle === "monthly" || billingCycle === "yearly")) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (Object.prototype.hasOwnProperty.call(body, "couponCode")) {
    return NextResponse.json({ error: "coupons_disabled" }, { status: 400 });
  }
  const country = normalizeCountry(billingCountry);
  if (typeof billingCountry !== "string" || !billingCountry.trim() || !/^[A-Z]{2}$/.test(country) || residencyConfirmed !== true) {
    return NextResponse.json({ error: "billing_country_required" }, { status: 400 });
  }
  try {
    await requireMembership(user.id, workspaceId, "billing:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (gateway === "paddle" && process.env.PADDLE_ENABLED !== "true") {
    return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
  }
  if (gateway === "paddle" && country === "VN" && process.env.PADDLE_ALLOW_VN !== "true") {
    return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
  }

  try {
    const db = getDb();
    const currentSubscription = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.workspaceId, workspaceId),
    });
    let creditApplied = 0;
    // Only same-currency VND upgrades receive the existing proration credit.
    // Switching to Paddle/USD starts at the catalog price; no cross-currency credit.
    if (
      gateway === "sepay" &&
      country === "VN" &&
      currentSubscription?.status === "active" &&
      currentSubscription.currency === "VND" &&
      currentSubscription.currentPeriodEnd &&
      (currentSubscription.planTier !== planTier || currentSubscription.billingCycle !== billingCycle)
    ) {
      const periodDays = currentSubscription.billingCycle === "yearly" ? 365 : 30;
      const daysLeft = Math.max(0, Math.ceil((currentSubscription.currentPeriodEnd.getTime() - Date.now()) / 86_400_000));
      creditApplied = Math.min(
        priceForCurrency(planTier, billingCycle, "VND"),
        prorationCredit(currentSubscription.planTier, currentSubscription.billingCycle === "yearly" ? "yearly" : "monthly", daysLeft, periodDays),
      );
    }
    const configuredAppUrl = (process.env.PUBLIC_APP_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "");
    if (!configuredAppUrl) return NextResponse.json({ error: "gateway_not_configured" }, { status: 503 });
    const result = await prepareCheckout(
      db,
      {
        workspaceId,
        planTier,
        billingCycle,
        gateway,
        billingCountry: country,
        residencyConfirmed: true,
        customerEmail: user.email,
        subscriptionId: currentSubscription?.id,
        creditApplied,
        returnUrl: `${configuredAppUrl}/workspaces/${encodeURIComponent(workspaceId)}/billing`,
        enforceRouting: true,
      },
      new Date(),
    );
    const qrImage = result.qrImage ?? (result.qrPayload
      ? result.qrPayload.startsWith("data:")
        ? result.qrPayload
        : await renderPngDataUrl(result.qrPayload)
      : undefined);
    return NextResponse.json({
      sessionId: result.sessionId,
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
    });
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
