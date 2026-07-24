import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { prepareCheckout, NotCheckoutableError, GatewayNotConfiguredError, isGatewayName, type Tier, type BillingCycle } from "@qr/billing-core";
import { renderPngDataUrl } from "@qr/qr";
import { getCurrentUser } from "@/lib/auth-guard.ts";
import { requireMembership } from "@/lib/workspace-guard.ts";

export const runtime = "nodejs";

interface Body {
  workspaceId?: string;
  planTier?: Tier;
  billingCycle?: BillingCycle;
  gateway?: string;
  couponCode?: string;
  subscriptionId?: string;
  returnUrl?: string;
}

export async function POST(req: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Body;
  const { workspaceId, planTier, billingCycle, gateway, couponCode, subscriptionId, returnUrl } = body;

  if (!workspaceId || !planTier || !billingCycle || !gateway || !isGatewayName(gateway)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  try {
    await requireMembership(user.id, workspaceId, "billing:write");
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const result = await prepareCheckout(
      getDb(),
      { workspaceId, planTier, billingCycle, gateway, couponCode, subscriptionId, returnUrl },
      new Date(),
    );
    // Render QR image: if qrPayload is already a data URL (some gateways return it), use directly;
    // otherwise render via qrcode library.
    const qrImage = result.qrPayload.startsWith("data:")
      ? result.qrPayload
      : await renderPngDataUrl(result.qrPayload);
    return NextResponse.json({
      sessionId: result.sessionId,
      gateway: result.gateway,
      originalAmount: result.originalAmount,
      discountAmount: result.discountAmount,
      amount: result.amount,
      couponCode: result.couponCode,
      payContent: result.payContent,
      qrImage,
      gatewayOrderId: result.gatewayOrderId,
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
    throw e;
  }
}
