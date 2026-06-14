import { NextResponse } from "next/server";
import { getDb } from "@qr/db";
import { prepareCheckout, NotCheckoutableError, isGatewayName, type Tier, type BillingCycle } from "@qr/billing-core";
import { renderPngDataUrl } from "@qr/qr";

export const runtime = "nodejs";

interface Body {
  workspaceId?: string;
  planTier?: Tier;
  billingCycle?: BillingCycle;
  gateway?: string;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const { workspaceId, planTier, billingCycle, gateway } = body;

  if (!workspaceId || !planTier || !billingCycle || !gateway || !isGatewayName(gateway)) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  try {
    const result = await prepareCheckout(
      getDb(),
      { workspaceId, planTier, billingCycle, gateway },
      new Date(),
    );
    const qrImage = await renderPngDataUrl(result.qrPayload);
    return NextResponse.json({
      sessionId: result.sessionId,
      gateway: result.gateway,
      amount: result.amount,
      payContent: result.payContent,
      qrImage,
      expiresAt: result.expiresAt.toISOString(),
    });
  } catch (e) {
    if (e instanceof NotCheckoutableError) {
      return NextResponse.json({ error: "not_checkoutable" }, { status: 400 });
    }
    throw e;
  }
}
